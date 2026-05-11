/**
 * Build Firestore `orders` documents for the customer mobile app (`source: mobile_app`).
 *
 * - Never sets root `finalPrice`, `finalPriceStatus`, `finalPriceUpdatedAt`, `finalPriceUpdatedBy`.
 * - Writes per-line `items[].needsFinalPrice`, `items[].finalPrice*`, and `orderPriceRollupStatus`.
 *
 * After building the payload, pass it to `setDoc` / `addDoc` and set `createdAt` / `updatedAt`
 * with `serverTimestamp()` (or your backend equivalent).
 */

import { OrderItemFinalPriceStatus } from '../constants/orderItemFinalPrice';
import type { OrderItemFinalPriceStatusValue } from '../constants/orderItemFinalPrice';
import type { OrderItemPricingType, SaleItem } from '../sales/types';
import {
  completeSaleItemsForOrderWrite,
  computeOrderPriceRollupStatus,
} from '../sales/orderPricing';

/** Root fields that must not be written on new orders (use line + rollup only). */
export const USER_APP_ORDER_OMIT_ROOT_FINAL_PRICE_FIELDS = [
  'finalPrice',
  'finalPriceStatus',
  'finalPriceUpdatedAt',
  'finalPriceUpdatedBy',
] as const;

export type UserAppOrderLineInput = {
  id?: string;
  name?: string;
  type?: 'service' | 'product';
  /** Salon / team id for this line; defaults to order root `providerId` */
  providerId?: string;
  /** Stylist Auth uid for this line; defaults to order root `stylistId` when set */
  stylistId?: string;
  serviceId?: string;
  serviceNameSnapshot?: string;
  baseUnitPriceSnapshot?: number;
  minPriceSnapshot?: number;
  maxPriceSnapshot?: number;
  priceDisplaySnapshot?: string;
  priceTypeSnapshot?: 'fixed' | 'range' | string;
  /** @deprecated Prefer explicit `pricingType`; otherwise derived from `priceTypeSnapshot` */
  pricingType?: OrderItemPricingType;
  unitPrice?: number;
  discount?: number;
  qty?: number;
  total?: number;
  bookingId?: string | null;
  needsFinalPrice?: boolean;
  finalPrice?: number | null;
  finalPriceStatus?: OrderItemFinalPriceStatusValue;
  finalPriceUpdatedAt?: string | null;
  finalPriceUpdatedBy?: string | null;
  /**
   * When `priceTypeSnapshot === 'range'` and the stylist has already proposed an amount
   * (booking / quote flow), set `true` so the line defaults to `awaiting_admin_decision`.
   * When `false` or omitted on a new range line, the line stays in `pending` (`needsFinalPrice: true`).
   */
  stylistHasProposedPrice?: boolean;
};

export type UserAppOrderCreateInput = {
  userId: string;
  providerId: string;
  /**
   * Firebase Auth UID of the stylist assigned to perform the service (same as `bookings.stylistId`).
   * Should be set whenever the order is tied to a stylist so rules and reporting can identify who did the work.
   */
  stylistId?: string;
  bookingIds: string[];
  items: UserAppOrderLineInput[];
  grandTotal: number;
  subtotalServices: number;
  amountOutstanding: number;
  amountPaidTotal?: number;
  amountRefundedTotal?: number;
  currency?: string;
  source?: string;
  orderStatus?: string;
  paymentStatus?: string;
  paymentPlanType?: string;
  customerNotes?: string | null;
  /** Optional idempotency key your API already uses */
  idempotencyKey?: string | null;
  depositAmountRequired?: number;
  depositDueAt?: unknown | null;
  remainingDueAt?: unknown | null;
};

/**
 * Converts user-app cart / booking lines (snapshots + optional hints) into canonical `SaleItem[]`
 * for rollup computation and for merging onto each stored `items[]` row.
 */
export function saleItemsFromUserAppOrderLines(
  lines: UserAppOrderLineInput[],
  options?: { idPrefix?: string }
): SaleItem[] {
  const prefix = options?.idPrefix ?? 'line';
  return lines.map((line, idx) => {
    const pricingType: OrderItemPricingType =
      line.pricingType === 'range' || line.priceTypeSnapshot === 'range'
        ? 'range'
        : 'fixed';

    const unit = Number(
      line.unitPrice ??
        line.baseUnitPriceSnapshot ??
        line.minPriceSnapshot ??
        0
    );
    const qty = Math.max(1, Math.floor(Number(line.qty ?? 1)));
    const disc = Number(line.discount ?? 0);
    const total =
      line.total != null ? Number(line.total) : Math.max(0, unit * qty - disc);

    let needsFinalPrice = line.needsFinalPrice;
    let finalPriceStatus = line.finalPriceStatus;

    if (pricingType === 'fixed') {
      needsFinalPrice = false;
      finalPriceStatus = finalPriceStatus ?? OrderItemFinalPriceStatus.NOT_NEEDED;
    } else {
      if (
        finalPriceStatus === OrderItemFinalPriceStatus.AWAITING_ADMIN_DECISION ||
        finalPriceStatus === OrderItemFinalPriceStatus.PRICE_UPDATED ||
        finalPriceStatus === OrderItemFinalPriceStatus.FINALIZED
      ) {
        needsFinalPrice = false;
      } else if (line.stylistHasProposedPrice) {
        needsFinalPrice = false;
        finalPriceStatus =
          finalPriceStatus ?? OrderItemFinalPriceStatus.AWAITING_ADMIN_DECISION;
      } else if (needsFinalPrice === undefined) {
        needsFinalPrice = true;
        finalPriceStatus = finalPriceStatus ?? OrderItemFinalPriceStatus.NOT_NEEDED;
      }
    }

    const saleItem: SaleItem = {
      id: line.id || `${prefix}_${idx}`,
      type: line.type ?? 'service',
      name:
        line.serviceNameSnapshot ||
        line.name ||
        line.serviceId ||
        'Service',
      unitPrice: unit,
      discount: disc,
      total,
      pricingType,
      needsFinalPrice: !!needsFinalPrice,
      finalPrice: line.finalPrice ?? null,
      finalPriceStatus: finalPriceStatus ?? OrderItemFinalPriceStatus.NOT_NEEDED,
      finalPriceUpdatedAt: line.finalPriceUpdatedAt ?? null,
      finalPriceUpdatedBy: line.finalPriceUpdatedBy ?? null,
      bookingId: line.bookingId ?? null,
    };

    return completeSaleItemsForOrderWrite([saleItem])[0]!;
  });
}

/**
 * Merges snapshot fields from each input line with computed per-line pricing fields.
 * Suitable for `setDoc(doc(db, 'orders', id), payload)` or `addDoc(collection(db, 'orders'), payload)`.
 *
 * Does **not** include `createdAt` / `updatedAt` — add `serverTimestamp()` in the caller.
 * Does **not** include deprecated root `finalPrice*`.
 */
export function buildUserAppFirestoreOrderPayload(
  input: UserAppOrderCreateInput
): Record<string, unknown> {
  const saleItems = saleItemsFromUserAppOrderLines(input.items);
  const orderPriceRollupStatus = computeOrderPriceRollupStatus(saleItems);

  const rootProvider = String(input.providerId ?? '').trim();
  const rootStylist =
    typeof input.stylistId === 'string' ? input.stylistId.trim() : '';

  const items = input.items.map((line, idx) => {
    const si = saleItems[idx]!;
    const bookingIdFromOrderArray =
      input.bookingIds[idx] != null ? String(input.bookingIds[idx]).trim() : '';
    const lineProvider =
      typeof line.providerId === 'string' && line.providerId.trim()
        ? line.providerId.trim()
        : rootProvider;
    const lineStylist =
      typeof line.stylistId === 'string' && line.stylistId.trim()
        ? line.stylistId.trim()
        : rootStylist;
    const row: Record<string, unknown> = {
      ...line,
      id: si.id,
      type: si.type,
      serviceNameSnapshot: line.serviceNameSnapshot ?? si.name,
      pricingType: si.pricingType,
      priceTypeSnapshot: line.priceTypeSnapshot ?? si.pricingType,
      needsFinalPrice: si.needsFinalPrice,
      finalPrice: si.finalPrice,
      finalPriceStatus: si.finalPriceStatus,
      finalPriceUpdatedAt: si.finalPriceUpdatedAt,
      finalPriceUpdatedBy: si.finalPriceUpdatedBy,
      bookingId:
        si.bookingId ??
        line.bookingId ??
        (bookingIdFromOrderArray ? bookingIdFromOrderArray : null),
    };
    if (lineProvider) {
      row.providerId = lineProvider;
    }
    if (lineStylist) {
      row.stylistId = lineStylist;
    }
    if (line.baseUnitPriceSnapshot != null) {
      row.baseUnitPriceSnapshot = line.baseUnitPriceSnapshot;
    }
    if (line.minPriceSnapshot != null) {
      row.minPriceSnapshot = line.minPriceSnapshot;
    }
    if (line.maxPriceSnapshot != null) {
      row.maxPriceSnapshot = line.maxPriceSnapshot;
    }
    if (line.priceDisplaySnapshot != null) {
      row.priceDisplaySnapshot = line.priceDisplaySnapshot;
    }
    if (line.serviceId != null) {
      row.serviceId = line.serviceId;
    }
    row.qty = line.qty ?? 1;
    const unit = si.unitPrice;
    row.unitPrice = unit;
    row.total = si.total;
    row.discount = si.discount ?? 0;
    return row;
  });

  const amountPaid = input.amountPaidTotal ?? 0;
  const amountRefunded = input.amountRefundedTotal ?? 0;

  const out: Record<string, unknown> = {
    userId: input.userId,
    providerId: input.providerId,
    bookingIds: input.bookingIds,
    bookingCount: input.bookingIds.length,
    items,
    orderPriceRollupStatus,
    grandTotal: input.grandTotal,
    subtotalServices: input.subtotalServices,
    subtotalExtras: 0,
    taxTotal: 0,
    discountTotal: 0,
    homeServiceFee: 0,
    platformFee: 0,
    amountOutstanding: input.amountOutstanding,
    amountPaidTotal: amountPaid,
    amountRefundedTotal: amountRefunded,
    remainingAmountRequired: input.amountOutstanding,
    depositAmountRequired: input.depositAmountRequired ?? 0,
    depositDueAt: input.depositDueAt ?? null,
    remainingDueAt: input.remainingDueAt ?? null,
    currency: input.currency ?? 'SAR',
    source: input.source ?? 'mobile_app',
    orderStatus: input.orderStatus ?? 'pending_payment',
    paymentStatus: input.paymentStatus ?? 'not_started',
    paymentPlanType: input.paymentPlanType ?? 'pay_later',
    customerNotes: input.customerNotes ?? null,
    idempotencyKey: input.idempotencyKey ?? null,
    fees: null,
    paymentIds: null,
    lastPaymentAt: null,
    paidAt: null,
    promoCode: null,
  };

  const sid =
    typeof input.stylistId === 'string' ? input.stylistId.trim() : '';
  if (sid) {
    out.stylistId = sid;
  }

  return out as typeof out & {
    userId: string;
    providerId: string;
    bookingIds: string[];
    items: typeof items;
    orderPriceRollupStatus: typeof orderPriceRollupStatus;
  };
}
