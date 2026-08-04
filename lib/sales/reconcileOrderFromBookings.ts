/**
 * Pure order↔booking price reconciliation.
 * Source of truth for final amounts: `bookings/{id}.finalPrice` (and locked status fallbacks).
 * `orders.items[]` + rollups are derived and rewritten atomically by callers.
 */
import { FinalPriceStatus } from '../constants/finalPriceStatus';
import { OrderItemFinalPriceStatus } from '../constants/orderItemFinalPrice';
import { paymentAmountPatchFromTotals } from './orderPaymentAmounts';

export type OrderLineResolveReason =
  | 'empty_booking_doc_id'
  | 'empty_items'
  | 'items_bookingId_match'
  | 'order_bookingIds_index'
  | 'single_line_fallback'
  | 'unresolved_multi_line';

export type ReconcileOrderOptions = {
  updatedBy?: string | null;
  /** In-flight booking write not yet visible in a read — overlay before reconcile */
  touchBookingId?: string;
  touchFinalPrice?: number;
  lineUpdatedAt?: Date;
};

function positiveNumber(value: unknown): number | null {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Billable final amount on a booking document. */
export function resolveBookingLineFinalPrice(booking: Record<string, unknown>): number | null {
  const fromFinal = positiveNumber(booking.finalPrice);
  if (fromFinal != null) return fromFinal;
  const status = String(booking.finalPriceStatus ?? '').trim();
  if (
    status === FinalPriceStatus.PRICE_UPDATED ||
    status === FinalPriceStatus.FINAL_PRICE_DONE_BY_ADMIN ||
    status === OrderItemFinalPriceStatus.FINALIZED ||
    status === 'finalized'
  ) {
    return positiveNumber(booking.baseUnitPriceSnapshot);
  }
  return null;
}

export function collectBookingIdsForOrder(
  orderData: Record<string, unknown>,
  extraBookingId?: string | null
): string[] {
  const fromOrder = Array.isArray(orderData.bookingIds)
    ? (orderData.bookingIds as unknown[]).map((x) => String(x).trim()).filter(Boolean)
    : [];
  const extra = extraBookingId?.trim();
  return [...new Set(extra ? [...fromOrder, extra] : fromOrder)];
}

export function resolveOrderLineIndexForBookingMeta(
  items: Array<Record<string, unknown>>,
  bookingDocId: string,
  orderData: Record<string, unknown>
): { index: number; reason: OrderLineResolveReason; bookingIdsOnOrder: string[] } {
  const bookingIdsOnOrder = collectBookingIdsForOrder(orderData);
  const b = String(bookingDocId).trim();
  if (!b) {
    return { index: -1, reason: 'empty_booking_doc_id', bookingIdsOnOrder };
  }
  if (items.length === 0) {
    return { index: -1, reason: 'empty_items', bookingIdsOnOrder };
  }

  const onLine = items.findIndex((it) => String(it.bookingId ?? '').trim() === b);
  if (onLine >= 0) {
    return { index: onLine, reason: 'items_bookingId_match', bookingIdsOnOrder };
  }

  if (bookingIdsOnOrder.includes(b)) {
    const pos = bookingIdsOnOrder.indexOf(b);
    if (pos >= 0 && pos < items.length) {
      return { index: pos, reason: 'order_bookingIds_index', bookingIdsOnOrder };
    }
  }

  if (items.length === 1) {
    return { index: 0, reason: 'single_line_fallback', bookingIdsOnOrder };
  }

  return { index: -1, reason: 'unresolved_multi_line', bookingIdsOnOrder };
}

/** Billable net for one raw `orders.items[]` row (aligned with sales readers). */
export function rawOrderLineNetBillable(it: Record<string, unknown>): number {
  const row = it as Record<string, unknown>;
  const legacyQty = Math.max(1, Math.floor(Number(row.qty ?? row.quantity ?? 1)));
  const disc = Number(row.discount ?? 0);
  if (row.total != null && row.total !== '') {
    const t = Number(row.total);
    return Number.isFinite(t) ? Math.max(0, t) : 0;
  }
  const unit = Number(row.unitPrice ?? row.price ?? row.baseUnitPriceSnapshot ?? 0);
  const fromUnit = Math.max(0, unit * legacyQty - disc);
  if (fromUnit > 0) return fromUnit;
  const fp = row.finalPrice != null && row.finalPrice !== '' ? Number(row.finalPrice) : NaN;
  if (Number.isFinite(fp) && fp > 0) {
    return Math.max(0, fp * legacyQty - disc);
  }
  return 0;
}

/**
 * Rebuild every order line that has a finalized booking price.
 * Unpriced lines keep their current order row (quoted amount) until the booking is finalized.
 */
export function reconcileOrderItemsFromBookings(
  items: Record<string, unknown>[],
  orderData: Record<string, unknown>,
  bookingsById: Map<string, Record<string, unknown>>,
  opts?: ReconcileOrderOptions
): Record<string, unknown>[] {
  const bookingIdsOnOrder = collectBookingIdsForOrder(orderData);
  const lineUpdatedAt = opts?.lineUpdatedAt ?? new Date();

  let next = items.map((it) => ({ ...it }));

  if (bookingIdsOnOrder.length > 0 && bookingIdsOnOrder.length === next.length) {
    next = next.map((line, i) => ({
      ...line,
      bookingId: bookingIdsOnOrder[i] || line.bookingId,
    }));
  }

  const idsToApply =
    bookingIdsOnOrder.length > 0 ? bookingIdsOnOrder : [...bookingsById.keys()];

  for (const bId of idsToApply) {
    let booking = bookingsById.get(bId);
    if (!booking && opts?.touchBookingId !== bId) continue;

    if (opts?.touchBookingId === bId && opts.touchFinalPrice != null) {
      booking = {
        ...(booking ?? { id: bId }),
        finalPrice: opts.touchFinalPrice,
        finalPriceStatus: FinalPriceStatus.FINAL_PRICE_DONE_BY_ADMIN,
      };
    }
    if (!booking) continue;

    const amount = resolveBookingLineFinalPrice(booking);
    if (amount == null) continue;

    const { index } = resolveOrderLineIndexForBookingMeta(next, bId, orderData);
    const lineIdx = index >= 0 ? index : next.length === 1 ? 0 : -1;
    if (lineIdx < 0) continue;

    const line: Record<string, unknown> = { ...next[lineIdx] };
    line.bookingId = bId;
    line.pricingType = line.pricingType || 'range';
    line.priceTypeSnapshot = line.priceTypeSnapshot || booking.priceTypeSnapshot || 'range';
    line.baseUnitPriceSnapshot = amount;
    line.unitPrice = amount;
    line.total = amount;
    line.needsFinalPrice = false;
    line.finalPrice = amount;
    line.finalPriceStatus = OrderItemFinalPriceStatus.FINALIZED;
    line.finalPriceUpdatedAt = lineUpdatedAt;
    line.finalPriceUpdatedBy = opts?.updatedBy ?? booking.finalPriceUpdatedBy ?? null;
    line.priceDisplaySnapshot = String(amount);
    delete line.awaitingAdminDecision;
    delete line.qty;
    delete line.quantity;
    next[lineIdx] = line;
  }

  return next;
}

export type OrderRollupFields = {
  items: Record<string, unknown>[];
  subtotalServices: number;
  grandTotal: number;
  total: number;
  amountOutstanding: number;
  outstandingTotal: number;
  remainingAmountRequired: number;
  orderPriceRollupStatus: string;
  paymentStatus?: string;
  orderStatus?: string;
  stylistId?: string;
};

/** Numeric + status rollups from reconciled lines (no Firestore sentinel fields). */
export function buildOrderRollupFields(
  items: Record<string, unknown>[],
  orderData: Record<string, unknown>,
  options?: {
    assignedStylistUid?: string | null;
    orderPriceRollupStatus?: string;
  }
): OrderRollupFields {
  const paid = Number(orderData.amountPaidTotal ?? 0);
  const homeFee = Number(orderData.homeServiceFee ?? 0);
  const extras = Number(orderData.subtotalExtras ?? orderData.specExtraFeeTotal ?? 0);
  const platformFee = Number(orderData.platformFee ?? 0);
  const discount = Number(orderData.discountTotal ?? orderData.discount ?? 0);
  const tax = Number(orderData.taxTotal ?? orderData.tax ?? 0);

  const subtotalServices = items.reduce(
    (sum, it) => sum + rawOrderLineNetBillable(it),
    0
  );
  const grandTotal = Math.max(
    0,
    subtotalServices + homeFee + extras + platformFee + tax - discount
  );

  const paymentFields = paymentAmountPatchFromTotals(grandTotal, paid);

  const rollup: OrderRollupFields = {
    items,
    subtotalServices,
    grandTotal: paymentFields.grandTotal,
    total: paymentFields.total,
    amountOutstanding: paymentFields.amountOutstanding,
    outstandingTotal: paymentFields.outstandingTotal,
    remainingAmountRequired: paymentFields.remainingAmountRequired,
    orderPriceRollupStatus: options?.orderPriceRollupStatus ?? 'all_items_finalized',
    paymentStatus: paymentFields.paymentStatus,
    orderStatus: paymentFields.orderStatus,
  };

  const stylist = options?.assignedStylistUid?.trim();
  if (stylist) {
    rollup.stylistId = stylist;
  }

  return rollup;
}
