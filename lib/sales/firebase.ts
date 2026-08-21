import { 
  collection, 
  query, 
  where, 
  getDocs, 
  addDoc,
  Timestamp,
  serverTimestamp,
  onSnapshot,
  Unsubscribe,
  doc,
  getDoc,
  updateDoc,
  deleteField,
  arrayUnion,
  writeBatch,
  runTransaction,
  limit,
  type DocumentData,
} from 'firebase/firestore';
import { db } from '../firebase';
import { STYLIST_ID_QUERY_FIELDS } from '../resolveStylistId';
import { mergeShowcaseSales, isShowcaseId } from '../demo/showcaseSalon';
import {
  loadClientAvatar,
  primeClientAvatarCache,
} from '../avatar/clientAvatarService';
import {
  parseSettlementProposalFromFirestore,
  parseSettlementRecordFromFirestore,
} from './settlementHelpers';
import { assertCanConfirmRemainingCash } from './orderSettlement';
import { FinalPriceStatus } from '../constants/finalPriceStatus';
import {
  OrderItemFinalPriceStatus,
  type OrderItemFinalPriceStatusValue,
} from '../constants/orderItemFinalPrice';
import type {
  Sale,
  SalesPeriod,
  SalesSummary,
  SaleItem,
  PaymentMethod,
  SaleStatus,
  OrderPriceRollupStatus,
  OrderItemPricingType,
} from './types';
import {
  computeOrderPriceRollupStatus,
  completeSaleItemsForOrderWrite,
} from './orderPricing';
import {
  buildOrderRollupFields,
  collectBookingIdsForOrder,
  reconcileOrderItemsFromBookings,
  resolveOrderLineIndexForBookingMeta,
} from './reconcileOrderFromBookings';
import { resolveOrderPaymentAmounts, paymentAmountPatchFromTotals } from './orderPaymentAmounts';
import {
  appendOrderLedgerEventToTransaction,
  grandTotalChangeNoteAr,
  mapFirestoreDocToLedgerEntry,
  shouldLogGrandTotalChange,
  type OrderLedgerTimelineEntry,
} from './orderLedger';
import {
  isCancelledOrderDoc,
  pickCancellationBookingStatus,
  resolveCancelledOrderLabel,
} from '../calendar/cancelledBooking';
import { isCancellationBookingStatus } from '../calendar/bookingStatusGuards';
import {
  orderBelongsToSalonProvider,
  resolveSalonProviderIdForCurrentUser,
} from '../provider/resolveSalonProviderId';

/**
 * Order document structure from Firestore
 * This is a flexible interface that adapts to your actual Firestore schema
 */
export interface OrderDocument {
  id: string;
  // Order identification
  orderId?: string;
  
  // Client information
  userId?: string;
  clientId?: string;
  clientName?: string;
  userSnapshot?: any;
  
  // Appointment link
  appointmentId?: string;
  bookingId?: string;
  /** Firestore booking document IDs linked to this order (user app often sets this when items lack items[].bookingId) */
  bookingIds?: string[];
  bookingCount?: number;
  
  /**
   * Order line — mixed “quote snapshot” + “billable” fields for historical reasons.
   *
   * **Billable (what totals use):** `unitPrice`, `total`. Readers also accept legacy `price` and
   * fall back to `baseUnitPriceSnapshot` when resolving `SaleItem.unitPrice` (see `normalizeRawOrderItemsToSaleItems`).
   *
   * **Original range quote (unchanged after stylist sets price):** `minPriceSnapshot`, `maxPriceSnapshot`,
   * `priceDisplaySnapshot` — audit/display only; not the charged amount.
   *
   * **Type labels:** `pricingType` and `priceTypeSnapshot` both indicate fixed vs range; prefer `pricingType` in app code.
   *
   * **`baseUnitPriceSnapshot`:** At checkout often the quoted mid/min; after `syncOrderAfterStylistFinalPrice` it is
   * overwritten with the **agreed unit amount** (same number as `unitPrice`) so the line still carries one “snapshot” field.
   *
   * **`finalPrice`:** Often `null` in the stylist→order sync path: the agreed amount is stored on `unitPrice`/`total`;
   * `finalPrice` is reserved for flows that explicitly lock a separate “final” column (e.g. admin finalized) or legacy reads.
   */
  items?: Array<{
    serviceId?: string;
    serviceNameSnapshot?: string;
    baseUnitPriceSnapshot?: number;
    minPriceSnapshot?: number;
    maxPriceSnapshot?: number;
    priceDisplaySnapshot?: string;
    extrasSnapshot?: any;
    notesSnapshot?: string | null;
    /** @deprecated Legacy only; readers expand into multiple SaleItems */
    qty?: number;
    id?: string;
    type?: 'service' | 'product';
    name?: string;
    serviceName?: string;
    productName?: string;
    /** @deprecated Legacy only */
    quantity?: number;
    unitPrice?: number;
    price?: number;
    discount?: number;
    total?: number;
    pricingType?: OrderItemPricingType;
    needsFinalPrice?: boolean;
    /** @deprecated Use `finalPriceStatus` */
    awaitingAdminDecision?: boolean;
    finalPrice?: number | null;
    /** `not_needed` | `awaiting_admin_decision` | `price_updated` | `finalized` (+ legacy strings on read) */
    finalPriceStatus?: string | null;
    finalPriceUpdatedAt?: Timestamp | Date | string | null;
    finalPriceUpdatedBy?: string | null;
    bookingId?: string | null;
    priceTypeSnapshot?: string;
  }>;
  services?: Array<any>; // Alternative field name
  products?: Array<any>; // Alternative field name
  
  // Pricing - Firebase structure
  subtotalServices?: number;
  subtotalExtras?: number;
  grandTotal?: number; // Main total field
  discountTotal?: number;
  taxTotal?: number;
  homeServiceFee?: number; // Fee for home service
  platformFee?: number;
  fees?: any;
  
  // Legacy pricing fields
  subtotal?: number;
  total?: number;
  outstandingTotal?: number;
  extraFee?: number;
  specExtraFeeTotal?: number;
  discount?: number;
  tax?: number;
  
  // Payment - Firebase structure
  amountOutstanding?: number; // Outstanding/unpaid amount
  amountPaidTotal?: number; // Amount already paid
  amountRefundedTotal?: number;
  paymentStatus?: string; // "pending", "paid", etc.
  orderStatus?: string; // "pending_payment", etc.
  paymentMethod?: string; // Legacy
  status?: string; // Legacy
  paymentIds?: string[] | null;
  paymentPlanType?: string;
  lastPaymentAt?: Timestamp | Date | string | null;
  paidAt?: Timestamp | Date | string | null;
  
  /**
   * Firebase Auth UID of the stylist who performs the service (same semantics as `bookings.stylistId`).
   * The salon/team is `providerId`; this field identifies **which account** is assigned.
   */
  stylistId?: string;
  employeeId?: string;
  employeeName?: string;
  /** Salon / business team id (e.g. team_1770…), not the stylist’s Auth uid */
  providerId?: string;
  providerName?: string;
  providerSnapshot?: any;
  
  // Dates
  createdAt?: Timestamp | Date | string;
  /** @deprecated Prefer `serviceDate` for sales/calendar; legacy order-day field */
  date?: string; // YYYY-MM-DD format
  /** Service day from linked booking(s) — used for sales list/filter */
  serviceDate?: string;
  /** Start time of earliest linked appointment (e.g. "10:00 AM") */
  serviceStartTime?: string | null;
  clientNameSnapshot?: string | null;
  updatedAt?: Timestamp | Date | string;
  depositDueAt?: Timestamp | Date | string | null;
  remainingDueAt?: Timestamp | Date | string | null;
  
  // Notes
  notes?: string | null;
  customerNotes?: string | null;
  
  // Other
  currency?: string;
  source?: string;
  promoCode?: string | null;
  depositAmountRequired?: number;
  remainingAmountRequired?: number;

  /**
   * @deprecated User-app legacy only — final price workflow belongs on `items[]`.
   * When lines omit `finalPrice*`, readers merge these into each line (see `normalizeRawOrderItemsToSaleItems`).
   */
  finalPrice?: number | null;
  finalPriceStatus?: string | null;
  finalPriceUpdatedAt?: Timestamp | Date | string | null;
  finalPriceUpdatedBy?: string | null;

  /** Aggregated from `items[]` only — no global final price decision */
  orderPriceRollupStatus?: OrderPriceRollupStatus | string | null;

  /** How the remaining balance will be settled (e.g. `"cash"` after customer selects cash for remainder) */
  remainingSettlementMethod?: string | null;
  remainingCashConfirmationStatus?: string | null;
  remainingCashRequestedAt?: Timestamp | Date | string | null;
  remainingCashReceivedAt?: Timestamp | Date | string | null;

  settlement?: Record<string, unknown> | null;
  settlementProposal?: Record<string, unknown> | null;

  travelApprovalStatus?: string | null;
  bookingStatus?: string | null;
}

/** Root-level legacy fields merged onto lines when `items[]` omits per-line final pricing */
type LegacyOrderLineFinalPrice = {
  finalPrice?: number | null;
  finalPriceStatus?: string | null;
  finalPriceUpdatedAt?: Timestamp | Date | string | null;
  finalPriceUpdatedBy?: string | null;
};

type RawOrderLine = NonNullable<OrderDocument['items']>[number];

function toIsoStringOrNull(v: unknown): string | null {
  if (v == null) return null;
  if (v instanceof Timestamp) return v.toDate().toISOString();
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'string') return v;
  return null;
}

function migrateRawToOrderItemFinalPriceStatus(
  raw: unknown,
  pricingType: OrderItemPricingType,
  needsFinalPrice: boolean,
  lineFinalPrice: number | null
): OrderItemFinalPriceStatusValue {
  const s = typeof raw === 'string' ? raw.trim() : '';
  if (
    s === OrderItemFinalPriceStatus.NOT_NEEDED ||
    s === OrderItemFinalPriceStatus.AWAITING_ADMIN_DECISION ||
    s === OrderItemFinalPriceStatus.PRICE_UPDATED ||
    s === OrderItemFinalPriceStatus.FINALIZED
  ) {
    return s;
  }
  if (s === 'price_updated' || s === FinalPriceStatus.PRICE_UPDATED) {
    return OrderItemFinalPriceStatus.PRICE_UPDATED;
  }
  if (s === 'final_price_done_by_admin' || s === FinalPriceStatus.FINAL_PRICE_DONE_BY_ADMIN) {
    return OrderItemFinalPriceStatus.FINALIZED;
  }
  if (s === 'awaiting_admin_decision' || s === FinalPriceStatus.AWAITING_ADMIN_DECISION) {
    return OrderItemFinalPriceStatus.AWAITING_ADMIN_DECISION;
  }
  if (s === 'pending_line_final') {
    return OrderItemFinalPriceStatus.NOT_NEEDED;
  }
  if (pricingType === 'fixed') {
    return OrderItemFinalPriceStatus.NOT_NEEDED;
  }
  if (needsFinalPrice) {
    return OrderItemFinalPriceStatus.NOT_NEEDED;
  }
  if (lineFinalPrice != null && Number.isFinite(lineFinalPrice)) {
    return OrderItemFinalPriceStatus.FINALIZED;
  }
  return OrderItemFinalPriceStatus.NOT_NEEDED;
}

/**
 * Maps Firestore lines to app SaleItems. Legacy `quantity` / `qty` > 1 is expanded
 * into multiple one-unit lines so the app never models quantity on a single row.
 */
function normalizeRawOrderItemsToSaleItems(
  rawItems: OrderDocument['items'],
  orderDocId: string,
  legacyOrderFinalPrice?: LegacyOrderLineFinalPrice | null
): SaleItem[] {
  if (!rawItems?.length) return [];
  const out: SaleItem[] = [];
  let globalIdx = 0;

  for (const item of rawItems as RawOrderLine[]) {
    const legacyQty = Math.max(1, Math.floor(Number(item.qty ?? item.quantity ?? 1)));
    const unit = Number(item.unitPrice ?? item.price ?? item.baseUnitPriceSnapshot ?? 0);
    const disc = Number(item.discount ?? 0);
    const lineNetTotal =
      item.total != null ? Number(item.total) : unit * legacyQty - disc;
    const perLineTotal = legacyQty > 0 ? lineNetTotal / legacyQty : lineNetTotal;
    const perLineDiscount = legacyQty > 0 ? disc / legacyQty : disc;

    const pricingType: OrderItemPricingType =
      item.pricingType === 'range' || item.priceTypeSnapshot === 'range'
        ? 'range'
        : 'fixed';

    const mergedStatusRaw =
      item.finalPriceStatus != null && String(item.finalPriceStatus).trim() !== ''
        ? item.finalPriceStatus
        : legacyOrderFinalPrice?.finalPriceStatus ?? null;

    const finalRaw =
      item.finalPrice !== undefined ? item.finalPrice : legacyOrderFinalPrice?.finalPrice;

    const finalPriceNum =
      finalRaw !== undefined && finalRaw !== null && finalRaw !== ''
        ? Number(finalRaw)
        : null;

    const mergedUpdatedAt =
      item.finalPriceUpdatedAt != null
        ? item.finalPriceUpdatedAt
        : legacyOrderFinalPrice?.finalPriceUpdatedAt ?? null;
    const mergedUpdatedBy =
      item.finalPriceUpdatedBy != null && String(item.finalPriceUpdatedBy) !== ''
        ? item.finalPriceUpdatedBy
        : legacyOrderFinalPrice?.finalPriceUpdatedBy ?? null;

    let needsFinalPrice = item.needsFinalPrice === true;
    if (item.needsFinalPrice === undefined) {
      if (pricingType === 'fixed') {
        needsFinalPrice = false;
      } else {
        const rs = String(mergedStatusRaw ?? '');
        const hasProgress =
          rs === 'price_updated' ||
          rs === FinalPriceStatus.PRICE_UPDATED ||
          rs === 'final_price_done_by_admin' ||
          rs === FinalPriceStatus.FINAL_PRICE_DONE_BY_ADMIN ||
          rs === OrderItemFinalPriceStatus.AWAITING_ADMIN_DECISION ||
          rs === OrderItemFinalPriceStatus.PRICE_UPDATED ||
          rs === OrderItemFinalPriceStatus.FINALIZED ||
          finalPriceNum != null;
        needsFinalPrice = !hasProgress;
      }
    }

    const itemFpStatus = migrateRawToOrderItemFinalPriceStatus(
      mergedStatusRaw,
      pricingType,
      needsFinalPrice,
      Number.isFinite(finalPriceNum as number) ? finalPriceNum : null
    );

    const baseId = item.id || `item_${orderDocId}_${globalIdx}`;

    for (let q = 0; q < legacyQty; q++) {
      out.push({
        id: legacyQty > 1 ? `${baseId}__${q}` : baseId,
        type: (item.type || 'service') as 'service' | 'product',
        name:
          item.name ||
          item.serviceName ||
          item.productName ||
          item.serviceNameSnapshot ||
          'عنصر',
        unitPrice: unit,
        discount: legacyQty > 1 ? perLineDiscount : disc,
        total: perLineTotal,
        pricingType,
        needsFinalPrice,
        finalPrice: Number.isFinite(finalPriceNum as number) ? finalPriceNum : null,
        finalPriceStatus: itemFpStatus,
        finalPriceUpdatedAt: toIsoStringOrNull(mergedUpdatedAt),
        finalPriceUpdatedBy:
          mergedUpdatedBy != null ? String(mergedUpdatedBy) : null,
        bookingId: item.bookingId ?? null,
      });
      globalIdx++;
    }
  }
  return out;
}

function mapServicesOrProductsToSaleItems(
  rows: Array<Record<string, any>>,
  orderDocId: string,
  prefix: string
): SaleItem[] {
  const synthetic: RawOrderLine[] = rows.map((row, index) => ({
    ...row,
    id: row.id || `${prefix}_${orderDocId}_${index}`,
    type: prefix === 'service' ? 'service' : 'product',
    name: row.name || row.serviceName || row.productName,
    qty: row.qty ?? row.quantity,
    quantity: row.quantity,
    unitPrice: row.unitPrice ?? row.price,
    price: row.price,
    discount: row.discount,
    total: row.total,
  }));
  return normalizeRawOrderItemsToSaleItems(synthetic, orderDocId, null);
}

function rollupStatusFromRawLines(lines: Array<Record<string, unknown>>): OrderPriceRollupStatus {
  const pseudo = normalizeRawOrderItemsToSaleItems(lines as OrderDocument['items'], '_', null);
  return computeOrderPriceRollupStatus(pseudo);
}

function computeOrderRollupPatch(
  items: any[],
  orderData: Record<string, any>,
  assignedStylistUid?: string | null
): Record<string, unknown> {
  const rollup = buildOrderRollupFields(items, orderData, {
    assignedStylistUid,
    orderPriceRollupStatus: rollupStatusFromRawLines(items),
  });

  return {
    ...rollup,
    finalPrice: deleteField(),
    finalPriceStatus: deleteField(),
    finalPriceUpdatedAt: deleteField(),
    finalPriceUpdatedBy: deleteField(),
    updatedAt: serverTimestamp(),
  };
}

function resolveOrderLineIndexForBooking(
  items: Array<Record<string, unknown>>,
  bookingDocId: string,
  orderData: Record<string, unknown>
): number {
  return resolveOrderLineIndexForBookingMeta(items, bookingDocId, orderData).index;
}

/**
 * After a booking document is created, persist its Firestore doc id on the matching order line
 * and on `bookingIds` so `syncOrderAfterStylistFinalPrice` can resolve the line reliably.
 */
export async function linkBookingToOrderDocument(
  orderId: string,
  bookingFirestoreDocId: string,
  lineIndex?: number
): Promise<void> {
  const logPrefix = '[linkBookingToOrderDocument]';
  const id = orderId?.trim();
  const b = bookingFirestoreDocId?.trim();

  if (!id || !b) {
    console.warn(`${logPrefix} Missing orderId or bookingFirestoreDocId — abort`);
    return;
  }

  const orderRef = doc(db, 'orders', id);
  let snap;
  try {
    snap = await getDoc(orderRef);
  } catch (e) {
    console.error(`${logPrefix} getDoc failed`, e);
    throw e;
  }
  if (!snap.exists()) {
    console.warn(`${logPrefix} Order doc not found — abort`, { orderId: id });
    return;
  }

  const o = snap.data() as Record<string, unknown>;
  const items = Array.isArray(o.items) ? o.items : [];
  const meta = resolveOrderLineIndexForBookingMeta(items as Array<Record<string, unknown>>, b, o);

  let idx =
    lineIndex !== undefined && lineIndex >= 0 ? lineIndex : meta.index;
  const resolveReason =
    lineIndex !== undefined && lineIndex >= 0 ? 'explicit_lineIndex' : meta.reason;

  if (lineIndex !== undefined && lineIndex >= 0) {
  } else {
  }

  if (idx < 0 && items.length === 1) {
    idx = 0;
  }
  if (idx < 0 || idx >= items.length) {
    console.warn(`${logPrefix} Could not resolve items[] index — abort`, {
      orderId: id,
      bookingId: b,
      lineIndex,
      resolvedIndex: meta.index,
      resolveReason,
      itemCount: items.length,
    });
    return;
  }

  try {
    await updateDoc(orderRef, {
      [`items.${idx}.bookingId`]: b,
      bookingIds: arrayUnion(b),
      updatedAt: serverTimestamp(),
    });
  } catch (e: any) {
    console.error(`${logPrefix} ❌ updateDoc failed`, {
      orderId: id,
      itemsIndex: idx,
      code: e?.code,
      message: e?.message,
    });
    throw e;
  }
}

/**
 * Atomically rebuild `orders/{orderId}` pricing from **all** linked bookings.
 * Safe for group orders: every save re-reads every `bookingIds[]` entry inside a transaction.
 */
export async function reconcileOrderFromLinkedBookings(
  orderId: string,
  options?: {
    touchBookingId?: string;
    touchFinalPrice?: number;
    updatedBy?: string | null;
    assignedStylistUid?: string | null;
  }
): Promise<void> {
  const logPrefix = '[reconcileOrderFromLinkedBookings]';
  const id = orderId?.trim();
  if (!id) {
    console.warn(`${logPrefix} Missing orderId — abort`);
    return;
  }

  const orderRef = doc(db, 'orders', id);
  const touchBookingId = options?.touchBookingId?.trim() || null;
  const touchFinalPrice = options?.touchFinalPrice;
  const updatedBy = options?.updatedBy ?? null;
  const assignedStylistUid = options?.assignedStylistUid?.trim() || null;

  try {
    await runTransaction(db, async (tx) => {
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists()) {
        console.warn(`${logPrefix} Order not found — abort`, { orderId: id });
        return;
      }

      const o = orderSnap.data() as Record<string, any>;
      const bookingIds = collectBookingIdsForOrder(o, touchBookingId);
      const items0 = Array.isArray(o.items) ? o.items.map((it: any) => ({ ...it })) : [];


      const bookingsById = new Map<string, Record<string, unknown>>();
      for (const bId of bookingIds) {
        const bRef = doc(db, 'bookings', bId);
        const bSnap = await tx.get(bRef);
        if (bSnap.exists()) {
          bookingsById.set(bId, { id: bId, ...bSnap.data() });
        }
      }

      const schedule = resolveServiceScheduleFromBookings([...bookingsById.values()]);

      let items = reconcileOrderItemsFromBookings(items0, o, bookingsById, {
        updatedBy,
        touchBookingId: touchBookingId ?? undefined,
        touchFinalPrice,
        lineUpdatedAt: new Date(),
      });

      // Legacy single-line order with no bookingIds array
      if (
        items.length === 1 &&
        bookingIds.length <= 1 &&
        touchBookingId &&
        touchFinalPrice != null &&
        Number.isFinite(touchFinalPrice) &&
        touchFinalPrice > 0
      ) {
        const line: Record<string, unknown> = { ...items[0] };
        line.bookingId = touchBookingId;
        line.baseUnitPriceSnapshot = touchFinalPrice;
        line.unitPrice = touchFinalPrice;
        line.total = touchFinalPrice;
        line.pricingType = line.pricingType || 'range';
        line.priceTypeSnapshot = line.priceTypeSnapshot || 'range';
        line.needsFinalPrice = false;
        line.finalPrice = touchFinalPrice;
        line.finalPriceStatus = OrderItemFinalPriceStatus.FINALIZED;
        line.finalPriceUpdatedAt = new Date();
        line.finalPriceUpdatedBy = updatedBy;
        line.priceDisplaySnapshot = String(touchFinalPrice);
        delete line.awaitingAdminDecision;
        delete line.qty;
        delete line.quantity;
        items = [line];
      }

      const previousAmounts = resolveOrderPaymentAmounts(o);

      const patch = computeOrderRollupPatch(items, o, assignedStylistUid);
      if (schedule.serviceDate) {
        patch.serviceDate = schedule.serviceDate;
      }
      if (schedule.serviceStartTime) {
        patch.serviceStartTime = schedule.serviceStartTime;
      }
      if (schedule.clientName && !resolveClientNameFromOrder(o as OrderDocument)) {
        patch.clientNameSnapshot = schedule.clientName;
      }

      const newGrandTotal = Number(patch.grandTotal ?? 0);
      const newOutstanding = Number(patch.amountOutstanding ?? 0);
      if (
        shouldLogGrandTotalChange(
          previousAmounts.grandTotal,
          newGrandTotal,
          previousAmounts.outstanding,
          newOutstanding
        )
      ) {
        appendOrderLedgerEventToTransaction(tx, {
          orderId: id,
          type: 'grand_total_updated',
          amount: 0,
          status: 'recorded',
          previousGrandTotal: previousAmounts.grandTotal,
          newGrandTotal,
          previousOutstanding: previousAmounts.outstanding,
          newOutstanding,
          note: grandTotalChangeNoteAr(
            previousAmounts.grandTotal,
            newGrandTotal,
            previousAmounts.outstanding,
            newOutstanding
          ),
          userId: typeof o.userId === 'string' ? o.userId : null,
          stylistId: typeof o.stylistId === 'string' ? o.stylistId : null,
          providerId: typeof o.providerId === 'string' ? o.providerId : null,
        });
      }

      tx.update(orderRef, patch);

    });
  } catch (e: any) {
    console.error(`${logPrefix} ❌ transaction failed`, {
      orderId: id,
      code: e?.code,
      message: e?.message,
    });
    throw e;
  }
}

/**
 * After stylist sets final price on a range booking:
 * - Rebuilds the whole order from all linked bookings (group-safe).
 * - Recomputes rollups (`grandTotal`, `amountOutstanding`, `orderPriceRollupStatus`).
 * - Removes deprecated root-level `finalPrice*` fields from the order document.
 *
 * Order document ID is expected to match booking.orderId when present (orders/{orderId}).
 */
export async function syncOrderAfterStylistFinalPrice(
  orderId: string,
  options: {
    bookingId: string;
    finalPrice: number;
    updatedBy: string | null;
    /** Same as `bookings.stylistId` — backfills `orders.stylistId` when missing */
    assignedStylistUid?: string | null;
  }
): Promise<void> {
  const logPrefix = '[syncOrderAfterStylistFinalPrice]';
  const id = orderId?.trim();
  const bookingId = options.bookingId?.trim();
  const finalPrice = options.finalPrice;
  const updatedBy = options.updatedBy;
  const assignedStylistUid = options.assignedStylistUid?.trim() || null;


  if (!id || !bookingId || !Number.isFinite(finalPrice) || finalPrice <= 0) {
    console.warn(`${logPrefix} Invalid args — abort`, {
      orderId: id,
      bookingId,
      finalPrice,
    });
    return;
  }

  await reconcileOrderFromLinkedBookings(id, {
    touchBookingId: bookingId,
    touchFinalPrice: finalPrice,
    updatedBy,
    assignedStylistUid,
  });
}

const repairScheduledOrderIds = new Set<string>();

function scheduleOrderPaymentFieldsRepair(
  orderId: string,
  grandTotal: number,
  paidAmount: number
): void {
  if (repairScheduledOrderIds.has(orderId)) return;
  repairScheduledOrderIds.add(orderId);
  const patch = paymentAmountPatchFromTotals(grandTotal, paidAmount);
  updateDoc(doc(db, 'orders', orderId), {
    amountOutstanding: patch.amountOutstanding,
    outstandingTotal: patch.outstandingTotal,
    remainingAmountRequired: patch.remainingAmountRequired,
    paymentStatus: patch.paymentStatus,
    orderStatus: patch.orderStatus,
    updatedAt: serverTimestamp(),
  }).catch((e) => {
    repairScheduledOrderIds.delete(orderId);
    console.warn('[scheduleOrderPaymentFieldsRepair]', orderId, e);
  });
}

function localDateYmdFromIso(iso: string): string {
  const dateObj = new Date(iso);
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseAppointmentClockToMinutes(timeStr: string): number {
  const raw = String(timeStr).trim();
  const m12 = raw.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (m12) {
    let h = Number(m12[1]);
    const min = Number(m12[2]);
    const ap = m12[3].toUpperCase();
    if (ap === 'PM' && h < 12) h += 12;
    if (ap === 'AM' && h === 12) h = 0;
    return h * 60 + min;
  }
  const m24 = raw.match(/^(\d{1,2}):(\d{2})/);
  if (m24) return Number(m24[1]) * 60 + Number(m24[2]);
  return 0;
}

export type ServiceScheduleFromBookings = {
  serviceDate: string | null;
  serviceStartTime: string | null;
  clientName: string | null;
};

/** Earliest linked booking defines service day/time for sales display. */
export function resolveServiceScheduleFromBookings(
  bookings: Array<Record<string, unknown>>
): ServiceScheduleFromBookings {
  let best: { date: string; time: string; minutes: number } | null = null;
  let clientName: string | null = null;

  for (const b of bookings) {
    const name =
      (typeof b.clientNameSnapshot === 'string' && b.clientNameSnapshot.trim()) ||
      (typeof b.clientName === 'string' && b.clientName.trim()) ||
      null;
    if (name) clientName = clientName || name;

    const d = String(b.date ?? '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
    const t = String(b.startTime ?? b.time ?? '12:00 AM').trim();
    const minutes = parseAppointmentClockToMinutes(t);
    if (!best || d < best.date || (d === best.date && minutes < best.minutes)) {
      best = { date: d, time: t, minutes };
    }
  }

  return {
    serviceDate: best?.date ?? null,
    serviceStartTime: best?.time ?? null,
    clientName,
  };
}

function resolveClientNameFromOrder(order: OrderDocument): string | null {
  const snap = order.userSnapshot as Record<string, unknown> | null | undefined;
  const fromSnap =
    (typeof snap?.name === 'string' && snap.name.trim()) ||
    (typeof snap?.displayName === 'string' && snap.displayName.trim()) ||
    (typeof snap?.fullName === 'string' && snap.fullName.trim()) ||
    null;

  return (
    (typeof order.clientName === 'string' && order.clientName.trim()) ||
    (typeof order.clientNameSnapshot === 'string' && order.clientNameSnapshot.trim()) ||
    fromSnap ||
    null
  );
}

function resolveSaleServiceDate(order: OrderDocument, createdAt: string): string {
  const serviceDate = String(order.serviceDate ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(serviceDate)) return serviceDate;
  const legacyOrderDate = String(order.date ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(legacyOrderDate)) return legacyOrderDate;
  return localDateYmdFromIso(createdAt);
}

function collectBookingIdsForOrderDoc(order: OrderDocument): string[] {
  const fromArray = Array.isArray(order.bookingIds)
    ? order.bookingIds.map((x) => String(x).trim()).filter(Boolean)
    : [];
  const fromItems = Array.isArray(order.items)
    ? order.items
        .map((item) => String(item.bookingId ?? '').trim())
        .filter(Boolean)
    : [];
  const primary = order.bookingId ? [String(order.bookingId).trim()] : [];
  const appointment = order.appointmentId ? [String(order.appointmentId).trim()] : [];
  return [...new Set([...fromArray, ...fromItems, ...primary, ...appointment].filter(Boolean))];
}

function orderHasExplicitServiceDate(order: OrderDocument): boolean {
  const serviceDate = String(order.serviceDate ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(serviceDate)) return true;
  const legacyOrderDate = String(order.date ?? '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(legacyOrderDate);
}

function isSaleDateInRange(saleDateYmd: string, filterStart: Date, filterEnd: Date): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(saleDateYmd)) return false;
  const [year, month, day] = saleDateYmd.split('-').map(Number);
  const saleDate = new Date(year, month - 1, day);
  const start = new Date(filterStart);
  start.setHours(0, 0, 0, 0);
  const end = new Date(filterEnd);
  end.setHours(23, 59, 59, 999);
  return saleDate >= start && saleDate <= end;
}

/** Pre-filter before booking lookup; linked orders defer to post-enrich filter by appointment day. */
function passesSaleDatePreFilter(
  order: OrderDocument,
  sale: Sale,
  filterStart: Date,
  filterEnd: Date
): boolean {
  if (orderHasExplicitServiceDate(order)) {
    const ymd = String(order.serviceDate ?? order.date ?? sale.date).trim();
    return isSaleDateInRange(ymd, filterStart, filterEnd);
  }
  if (collectBookingIdsForOrderDoc(order).length > 0) {
    return true;
  }
  return isSaleDateInRange(sale.date, filterStart, filterEnd);
}

async function buildSalesFromOrderSnapshot(
  docs: Array<{ id: string; data: () => DocumentData }>,
  filterStart: Date | null,
  filterEnd: Date | null,
  salonProviderId?: string | null
): Promise<Sale[]> {
  const rows: Array<{ id: string; order: OrderDocument; sale: Sale }> = [];

  for (const docSnap of docs) {
    try {
      const orderData = { id: docSnap.id, ...docSnap.data() } as OrderDocument;
      if (salonProviderId && !orderBelongsToSalonProvider(orderData, salonProviderId)) {
        continue;
      }
      const sale = orderToSale(orderData, docSnap.id);
      if (filterStart && filterEnd) {
        if (!passesSaleDatePreFilter(orderData, sale, filterStart, filterEnd)) {
          continue;
        }
      }
      rows.push({ id: docSnap.id, order: orderData, sale });
    } catch (error) {
      console.error(`Error converting order ${docSnap.id} to sale:`, error);
    }
  }

  const enriched = await enrichSalesMetadata(rows);
  if (!filterStart || !filterEnd) return enriched;
  return enriched.filter((sale) => isSaleDateInRange(sale.date, filterStart, filterEnd));
}

async function enrichSalesMetadata(
  rows: Array<{ id: string; order: OrderDocument; sale: Sale }>
): Promise<Sale[]> {
  const userIdsNeeded = new Map<string, number[]>();
  const avatarUserIdsNeeded = new Map<string, number[]>();
  const bookingKeysNeeded = new Map<string, number[]>();
  const cancelledStatusKeysNeeded = new Map<string, number[]>();

  rows.forEach((row, index) => {
    const { order, sale } = row;
    const uid = String(order.userId || order.clientId || sale.clientId || '').trim();
    if (!sale.clientName && uid) {
      if (!userIdsNeeded.has(uid)) userIdsNeeded.set(uid, []);
      userIdsNeeded.get(uid)!.push(index);
    }
    if (uid) {
      if (!avatarUserIdsNeeded.has(uid)) avatarUserIdsNeeded.set(uid, []);
      avatarUserIdsNeeded.get(uid)!.push(index);
    }

    const bookingIds = collectBookingIdsForOrderDoc(order);
    const hasServiceDate = /^\d{4}-\d{2}-\d{2}$/.test(String(order.serviceDate ?? '').trim());
    if (!hasServiceDate && bookingIds.length > 0) {
      const key = bookingIds.join('|');
      if (!bookingKeysNeeded.has(key)) bookingKeysNeeded.set(key, []);
      bookingKeysNeeded.get(key)!.push(index);
    }

    if (
      sale.isCancelledOrder &&
      !isCancellationBookingStatus(sale.linkedBookingStatus)
    ) {
      if (bookingIds.length > 0) {
        const key = bookingIds.join('|');
        if (!cancelledStatusKeysNeeded.has(key)) cancelledStatusKeysNeeded.set(key, []);
        cancelledStatusKeysNeeded.get(key)!.push(index);
      }
    }
  });

  await Promise.all([
    ...[...userIdsNeeded.entries()].map(async ([uid, indices]) => {
      try {
        const stylistId =
          String(rows[indices[0]]?.order.stylistId || rows[indices[0]]?.order.providerId || '').trim() ||
          null;
        let name = resolveClientNameFromOrder(rows[indices[0]].order);

        if (!name && stylistId) {
          const clientSnap = await getDocs(
            query(
              collection(db, 'clients'),
              where('stylistId', '==', stylistId),
              where('userId', '==', uid),
              limit(1)
            )
          );
          if (!clientSnap.empty) {
            const data = clientSnap.docs[0].data();
            name =
              (typeof data.nameSnapshot === 'string' && data.nameSnapshot.trim()) ||
              null;
          }
        }

        if (!name) return;
        indices.forEach((i) => {
          rows[i].sale.clientName = name;
        });
      } catch (e) {
        console.warn('[enrichSalesMetadata] client lookup failed', uid, e);
      }
    }),
    ...[...avatarUserIdsNeeded.entries()].map(async ([uid, indices]) => {
      try {
        const stylistId =
          String(rows[indices[0]]?.order.stylistId || rows[indices[0]]?.order.providerId || '').trim() ||
          null;
        const avatar = await loadClientAvatar({
          userId: uid,
          stylistId,
          fallbackUrl: rows[indices[0]]?.sale.clientAvatarUrl ?? null,
          fallbackColorIndex: rows[indices[0]]?.sale.clientAvatarColorIndex ?? null,
        });
        indices.forEach((i) => {
          rows[i].sale.clientAvatarUrl = avatar.avatarUrl;
          rows[i].sale.clientAvatarColorIndex = avatar.colorIndex;
        });
        primeClientAvatarCache({ userId: uid }, avatar);
      } catch (e) {
        console.warn('[enrichSalesMetadata] avatar lookup failed', uid, e);
      }
    }),
    ...[...bookingKeysNeeded.entries()].map(async ([key, indices]) => {
      try {
        const ids = key.split('|').filter(Boolean);
        const bookings: Array<Record<string, unknown>> = [];
        for (const id of ids) {
          const snap = await getDoc(doc(db, 'bookings', id));
          if (snap.exists()) bookings.push({ id, ...snap.data() });
        }
        const schedule = resolveServiceScheduleFromBookings(bookings);
        const cancellationStatus = pickCancellationBookingStatus(
          bookings.map((b) => String(b.bookingStatus ?? ''))
        );
        indices.forEach((i) => {
          if (schedule.serviceDate) rows[i].sale.date = schedule.serviceDate;
          if (schedule.serviceStartTime) rows[i].sale.time = schedule.serviceStartTime;
          if (!rows[i].sale.clientName && schedule.clientName) {
            rows[i].sale.clientName = schedule.clientName;
          }
          if (
            rows[i].sale.isCancelledOrder &&
            cancellationStatus &&
            !isCancellationBookingStatus(rows[i].sale.linkedBookingStatus)
          ) {
            rows[i].sale.linkedBookingStatus = cancellationStatus;
            rows[i].sale.cancelledOrderLabel = resolveCancelledOrderLabel(
              {
                orderStatus: rows[i].order.orderStatus,
                paymentStatus: rows[i].order.paymentStatus,
                status: rows[i].order.status,
                travelApprovalStatus: rows[i].order.travelApprovalStatus,
                bookingStatus: rows[i].order.bookingStatus,
              },
              cancellationStatus
            );
          }
        });
      } catch (e) {
        console.warn('[enrichSalesMetadata] booking lookup failed', key, e);
      }
    }),
    ...[...cancelledStatusKeysNeeded.entries()].map(async ([key, indices]) => {
      try {
        const ids = key.split('|').filter(Boolean);
        const bookingStatuses: string[] = [];
        for (const id of ids) {
          const snap = await getDoc(doc(db, 'bookings', id));
          if (!snap.exists()) continue;
          bookingStatuses.push(String(snap.data().bookingStatus ?? ''));
        }
        const cancellationStatus = pickCancellationBookingStatus(bookingStatuses);
        if (!cancellationStatus) return;
        indices.forEach((i) => {
          rows[i].sale.linkedBookingStatus = cancellationStatus;
          rows[i].sale.cancelledOrderLabel = resolveCancelledOrderLabel(
            {
              orderStatus: rows[i].order.orderStatus,
              paymentStatus: rows[i].order.paymentStatus,
              status: rows[i].order.status,
              travelApprovalStatus: rows[i].order.travelApprovalStatus,
              bookingStatus: rows[i].order.bookingStatus,
            },
            cancellationStatus
          );
        });
      } catch (e) {
        console.warn('[enrichSalesMetadata] cancelled booking status lookup failed', key, e);
      }
    }),
  ]);

  return rows.map((r) => r.sale);
}

function orderToSale(order: OrderDocument, orderDocId: string): Sale {
  let items: SaleItem[] = [];

  if (order.items && Array.isArray(order.items)) {
    items = normalizeRawOrderItemsToSaleItems(order.items, orderDocId, {
      finalPrice: order.finalPrice,
      finalPriceStatus: order.finalPriceStatus,
      finalPriceUpdatedAt: order.finalPriceUpdatedAt,
      finalPriceUpdatedBy: order.finalPriceUpdatedBy,
    });
  } else if (order.services && Array.isArray(order.services)) {
    items = mapServicesOrProductsToSaleItems(order.services, orderDocId, 'service');
  } else if (order.products && Array.isArray(order.products)) {
    items = mapServicesOrProductsToSaleItems(order.products, orderDocId, 'product');
  }

  if (items.length === 0) {
    const fallback = Number(order.total ?? order.subtotal ?? order.grandTotal ?? 0);
    items = [
      {
        id: `item_${orderDocId}_0`,
        type: 'service',
        name: 'خدمة',
        unitPrice: fallback,
        discount: order.discount || 0,
        total: fallback,
        pricingType: 'fixed',
        needsFinalPrice: false,
        finalPrice: null,
        finalPriceStatus: OrderItemFinalPriceStatus.NOT_NEEDED,
        finalPriceUpdatedAt: null,
        finalPriceUpdatedBy: null,
        bookingId: null,
      },
    ];
  }

  const subtotal =
    order.subtotal ?? items.reduce((sum, item) => sum + item.total, 0);
  const discount = order.discount || 0;
  const tax = order.tax || 0;
  const extraFee = order.extraFee || order.specExtraFeeTotal || 0;
  const lineTotal = order.total || (subtotal + extraFee - discount + tax);
  const total =
    order.grandTotal != null ? Number(order.grandTotal) : Number(lineTotal);
  
  // Extract dates
  let createdAt: string;
  if (order.createdAt) {
    if (order.createdAt instanceof Timestamp) {
      createdAt = order.createdAt.toDate().toISOString();
    } else if (order.createdAt instanceof Date) {
      createdAt = order.createdAt.toISOString();
    } else {
      createdAt = order.createdAt;
    }
  } else {
    createdAt = new Date().toISOString();
  }

  const date = resolveSaleServiceDate(order, createdAt);
  const time =
    (typeof order.serviceStartTime === 'string' && order.serviceStartTime.trim()) ||
    (order as any).time ||
    (order as any).startTime ||
    null;
  
  // Map payment method
  const paymentMethodMap: Record<string, PaymentMethod> = {
    'cash': 'cash',
    'card': 'card',
    'credit_card': 'card',
    'debit_card': 'card',
    'transfer': 'transfer',
    'bank_transfer': 'transfer',
    'other': 'other',
  };
  const paymentMethod = paymentMethodMap[order.paymentMethod?.toLowerCase() || ''] || 'cash';

  // Map status (refined after amounts — see below)
  const statusMap: Record<string, SaleStatus> = {
    paid: 'paid',
    completed: 'paid',
    pending: 'pending',
    refunded: 'refunded',
    refund: 'refunded',
    no_show: 'no_show',
    cancelled: 'pending',
  };

  // Extract employee information
  const employeeId = order.employeeId || order.stylistId || order.providerId || null;
  const employeeName = order.employeeName || order.providerName || order.stylistNameSnapshot || order.providerNameSnapshot || null;

  // Extract client information
  const clientId = order.clientId || order.userId || null;
  const clientName = resolveClientNameFromOrder(order);

  // Extract booking ID (prefer bookingIds[], then line items, then legacy fields)
  const linkedBookingIds = collectBookingIdsForOrderDoc(order);
  const bookingId = linkedBookingIds[0] ?? null;

  const grandTotalNum = total;

  const resolvedAmounts = resolveOrderPaymentAmounts(order, { grandTotal: grandTotalNum });
  const outstandingTotal = resolvedAmounts.outstanding;
  const paidAmount = resolvedAmounts.paidAmount;

  if (resolvedAmounts.fieldsWereInconsistent) {
    scheduleOrderPaymentFieldsRepair(orderDocId, resolvedAmounts.grandTotal, resolvedAmounts.paidAmount);
  }

  let status: SaleStatus =
    statusMap[order.status?.toLowerCase() || order.paymentStatus?.toLowerCase() || ''] || 'paid';
  if (resolvedAmounts.paymentStatus === 'partially_paid') {
    status = 'pending';
  }
  if (outstandingTotal > 0.005 && status === 'paid') {
    status = 'pending';
  }

  const orderPriceRollupStatus: OrderPriceRollupStatus =
    (order.orderPriceRollupStatus as OrderPriceRollupStatus) ||
    computeOrderPriceRollupStatus(items);

  const linkedBookingStatus =
    (typeof order.bookingStatus === 'string' && order.bookingStatus.trim()) || null;
  const isCancelledOrder = isCancelledOrderDoc({
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    status: order.status,
    travelApprovalStatus: order.travelApprovalStatus,
    bookingStatus: linkedBookingStatus,
  });
  const cancelledOrderLabel = isCancelledOrder
    ? resolveCancelledOrderLabel({
        orderStatus: order.orderStatus,
        paymentStatus: order.paymentStatus,
        status: order.status,
        travelApprovalStatus: order.travelApprovalStatus,
        bookingStatus: linkedBookingStatus,
      })
    : null;

  return {
    id: orderDocId,
    clientId,
    clientName,
    appointmentId: order.appointmentId || null,
    bookingId: bookingId,
    items,
    subtotal,
    extraFee,
    discount,
    tax,
    total,
    outstandingTotal,
    paidAmount,
    paymentMethod,
    status,
    notes: order.notes || null,
    employeeId,
    employeeName,
    createdAt,
    date,
    time,
    orderPriceRollupStatus,
    orderPaymentStatus: order.paymentStatus ?? null,
    orderPaymentPlanType: order.paymentPlanType ?? null,
    orderRemainingSettlementMethod: order.remainingSettlementMethod ?? null,
    remainingCashConfirmationStatus: order.remainingCashConfirmationStatus ?? null,
    depositAmountRequired:
      order.depositAmountRequired != null ? Number(order.depositAmountRequired) : null,
    settlement: parseSettlementRecordFromFirestore(order.settlement),
    settlementProposal: parseSettlementProposalFromFirestore(order.settlementProposal),
    isCancelledOrder,
    cancelledOrderLabel,
    orderStatus: order.orderStatus ?? null,
    linkedBookingStatus,
  };
}

/**
 * Get date range for period filter
 */
function getDateRangeForPeriod(period: SalesPeriod): { start: Date; end: Date } {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  
  switch (period) {
    case 'today':
      return {
        start: new Date(today),
        end: new Date(today.getTime() + 24 * 60 * 60 * 1000 - 1),
      };
    case 'thisWeek':
      const weekStart = new Date(today);
      weekStart.setDate(today.getDate() - today.getDay()); // Start of week (Sunday)
      return {
        start: weekStart,
        end: now,
      };
    case 'thisMonth':
      const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
      return {
        start: monthStart,
        end: now,
      };
    default:
      return {
        start: new Date(0),
        end: now,
      };
  }
}

/** Pure aggregation from an in-memory list (used by real-time subscription + one-shot fetch). */
export function summarizeSalesList(salesList: Sale[]): SalesSummary {
  const activeSales = salesList.filter((sale) => !sale.isCancelledOrder);
  const totalSales = activeSales.reduce((sum, sale) => sum + sale.total, 0);
  const totalTransactions = activeSales.length;
  const averageTicket = totalTransactions > 0 ? Math.round(totalSales / totalTransactions) : 0;

  const byService: Record<string, { total: number; count: number }> = {};
  const byEmployee: Record<string, { total: number; count: number }> = {};

  activeSales.forEach((sale) => {
    sale.items.forEach((item) => {
      if (item.type === "service") {
        if (!byService[item.name]) {
          byService[item.name] = { total: 0, count: 0 };
        }
        byService[item.name].total += item.total;
        byService[item.name].count += 1;
      }
    });

    if (sale.employeeId) {
      if (!byEmployee[sale.employeeId]) {
        byEmployee[sale.employeeId] = { total: 0, count: 0 };
      }
      byEmployee[sale.employeeId].total += sale.total;
      byEmployee[sale.employeeId].count += 1;
    }
  });

  return {
    totalSales,
    totalTransactions,
    averageTicket,
    byService,
    byEmployee,
  };
}

export function dailyTotalsFromSalesList(salesList: Sale[]): Record<string, number> {
  const daily: Record<string, number> = {};
  salesList.forEach((sale) => {
    if (sale.isCancelledOrder) return;
    const dateKey = sale.date;
    if (!daily[dateKey]) {
      daily[dateKey] = 0;
    }
    daily[dateKey] += sale.total;
  });
  return daily;
}

/**
 * Provider records that the client paid the outstanding balance in cash.
 * Cash is never chosen in the customer app — only confirmed here after service.
 */
export async function confirmRemainingCashReceived(orderId: string): Promise<void> {
  const orderRef = doc(db, 'orders', orderId);
  const snap = await getDoc(orderRef);
  if (!snap.exists()) {
    throw new Error('Order not found');
  }
  const order = { id: snap.id, ...snap.data() } as OrderDocument;

  assertCanConfirmRemainingCash(order);

  const grandTotal = Number(order.grandTotal ?? order.total ?? 0);
  const resolved = resolveOrderPaymentAmounts(order, { grandTotal });
  const outstanding = resolved.outstanding;

  if (outstanding <= 0) {
    throw new Error('No outstanding balance to confirm');
  }

  const newPaidTotal = resolved.paidAmount + outstanding;
  const paymentPatch = paymentAmountPatchFromTotals(grandTotal, newPaidTotal);
  const payRef = doc(collection(db, 'orderPayments'));
  const ts = serverTimestamp();

  const batch = writeBatch(db);

  batch.update(orderRef, {
    remainingSettlementMethod: 'cash',
    remainingCashConfirmationStatus: 'received',
    amountPaidTotal: paymentPatch.amountPaidTotal,
    amountOutstanding: paymentPatch.amountOutstanding,
    remainingAmountRequired: paymentPatch.remainingAmountRequired,
    outstandingTotal: paymentPatch.outstandingTotal,
    paymentStatus: paymentPatch.paymentStatus,
    orderStatus: paymentPatch.orderStatus,
    paidAt: ts,
    lastPaymentAt: ts,
    remainingCashReceivedAt: ts,
    updatedAt: ts,
    paymentIds: arrayUnion(payRef.id),
  });

  batch.set(payRef, {
    orderId,
    userId: order.userId ?? null,
    providerId: order.providerId ?? null,
    stylistId: order.stylistId ?? null,
    amount: outstanding,
    currency: order.currency ?? 'SAR',
    type: 'remaining_cash',
    status: 'succeeded',
    gateway: 'cash',
    gatewayStatus: 'paid',
    gatewayMessage: 'CASH_RECEIVED',
    paidAt: ts,
    createdAt: ts,
    updatedAt: ts,
    bookingId: order.bookingId ?? null,
    bookingIds: order.bookingIds ?? [],
  });

  await batch.commit();
}

/** One row from root `orderPayments` (deposit, ledger events, etc.) */
export type OrderPaymentLedgerEntry = OrderLedgerTimelineEntry;

/**
 * Live list of payment records for an order (deposit vs cash remainder, etc.).
 */
export function subscribeOrderPaymentsForOrder(
  orderId: string,
  callback: (entries: OrderPaymentLedgerEntry[]) => void
): Unsubscribe {
  if (!orderId || isShowcaseId(orderId)) {
    callback([]);
    return () => {};
  }
  const q = query(collection(db, 'orderPayments'), where('orderId', '==', orderId));
  return onSnapshot(
    q,
    (snap) => {
      const entries: OrderPaymentLedgerEntry[] = snap.docs.map((d) =>
        mapFirestoreDocToLedgerEntry(d.id, d.data() as Record<string, unknown>)
      );
      entries.sort((a, b) => a.atMs - b.atMs);
      callback(entries);
    },
    (err) => {
      console.error('subscribeOrderPaymentsForOrder', orderId, err);
      callback([]);
    }
  );
}

const ORDER_SALON_QUERY_FIELDS = [...STYLIST_ID_QUERY_FIELDS, 'providerId'] as const;

function mergeOrderDocsById<T extends { id: string }>(groups: T[][]): T[] {
  const seen = new Set<string>();
  const docs: T[] = [];
  for (const group of groups) {
    for (const docSnap of group) {
      if (seen.has(docSnap.id)) continue;
      seen.add(docSnap.id);
      docs.push(docSnap);
    }
  }
  return docs;
}

function sortSalesNewestFirst(sales: Sale[]): Sale[] {
  return [...sales].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

async function fetchOrderDocsForSalon(salonProviderId: string) {
  const ordersRef = collection(db, 'orders');
  const groups = await Promise.all(
    ORDER_SALON_QUERY_FIELDS.map(async (field) => {
      try {
        const snapshot = await getDocs(query(ordersRef, where(field, '==', salonProviderId)));
        return snapshot.docs;
      } catch (error) {
        console.warn(`Orders query failed (${field}):`, error);
        return [];
      }
    })
  );
  return mergeOrderDocsById(groups);
}

/**
 * Firebase API for sales/orders
 */
export const salesFirebaseApi = {
  /**
   * List sales/orders from Firestore
   */
  async listSales(period?: SalesPeriod, startDate?: Date, endDate?: Date): Promise<Sale[]> {
    try {
      const salonProviderId = await resolveSalonProviderIdForCurrentUser();
      if (!salonProviderId) {
        return sortSalesNewestFirst(mergeShowcaseSales([], null, null));
      }

      let filterStart: Date | null = null;
      let filterEnd: Date | null = null;

      if (period && period !== 'custom') {
        const range = getDateRangeForPeriod(period);
        filterStart = range.start;
        filterEnd = range.end;
      } else if (startDate && endDate) {
        filterStart = startDate;
        filterEnd = new Date(
          endDate.getFullYear(),
          endDate.getMonth(),
          endDate.getDate(),
          23,
          59,
          59,
          999
        );
      }

      const docs = await fetchOrderDocsForSalon(salonProviderId);
      const sales = await buildSalesFromOrderSnapshot(
        docs,
        filterStart,
        filterEnd,
        salonProviderId
      );
      return sortSalesNewestFirst(mergeShowcaseSales(sales, filterStart, filterEnd));
    } catch (error) {
      console.error('Error fetching orders from Firestore:', error);
      return sortSalesNewestFirst(mergeShowcaseSales([], null, null));
    }
  },
  
  /**
   * Get sales summary
   */
  async getSummary(period?: SalesPeriod, startDate?: Date, endDate?: Date): Promise<SalesSummary> {
    const salesList = await this.listSales(period, startDate, endDate);
    return summarizeSalesList(salesList);
  },
  
  /**
   * Get daily sales breakdown
   */
  async getDailySales(period?: SalesPeriod, startDate?: Date, endDate?: Date): Promise<Record<string, number>> {
    const salesList = await this.listSales(period, startDate, endDate);
    return dailyTotalsFromSalesList(salesList);
  },
  
  /**
   * Add a new sale/order to Firestore
   */
  async addSale(sale: Omit<Sale, 'id' | 'createdAt' | 'date'>): Promise<Sale> {
    try {
      const now = new Date();
      // Use local date components to avoid UTC conversion
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;

      const itemsForWrite = completeSaleItemsForOrderWrite(sale.items);

      // Convert Sale to OrderDocument format (no root finalPrice* — only line + rollup)
      const orderData: Omit<OrderDocument, 'id'> = {
        userId: sale.clientId || undefined,
        clientId: sale.clientId || undefined,
        clientName: sale.clientName || undefined,
        appointmentId: sale.appointmentId || undefined,
        bookingId: sale.bookingId || sale.appointmentId || undefined,
        orderPriceRollupStatus:
          sale.orderPriceRollupStatus || computeOrderPriceRollupStatus(itemsForWrite),
        items: itemsForWrite.map((item) => ({
          id: item.id,
          type: item.type,
          name: item.name,
          unitPrice: item.unitPrice,
          discount: item.discount || 0,
          total: item.total,
          pricingType: item.pricingType,
          needsFinalPrice: item.needsFinalPrice,
          finalPrice: item.finalPrice,
          finalPriceStatus: item.finalPriceStatus,
          finalPriceUpdatedAt: item.finalPriceUpdatedAt ?? null,
          finalPriceUpdatedBy: item.finalPriceUpdatedBy ?? null,
          bookingId: item.bookingId ?? null,
        })),
        subtotal: sale.subtotal,
        total: sale.total,
        outstandingTotal: sale.outstandingTotal || 0,
        extraFee: sale.extraFee || 0,
        discount: sale.discount || 0,
        tax: sale.tax || 0,
        paymentMethod: sale.paymentMethod,
        status: sale.status,
        notes: sale.notes || undefined,
        employeeId: sale.employeeId || undefined,
        employeeName: sale.employeeName || undefined,
        stylistId: sale.employeeId || undefined,
        providerId: sale.employeeId || undefined,
        providerName: sale.employeeName || undefined,
        createdAt: serverTimestamp() as any,
        date: dateStr,
        updatedAt: serverTimestamp() as any,
      };
      
      const docRef = await addDoc(collection(db, 'orders'), orderData);
      
      // Return the created sale
      const newSale: Sale = {
        ...sale,
        id: docRef.id,
        createdAt: now.toISOString(),
        date: dateStr,
      };
      
      return newSale;
    } catch (error) {
      console.error('Error adding order to Firestore:', error);
      throw error;
    }
  },
  
  /**
   * Subscribe to real-time updates for orders
   */
  confirmRemainingCashReceived,

  saveOrderRangeFinalPrices: async (...args: Parameters<typeof import('./orderSettlement').saveOrderRangeFinalPrices>) => {
    const { saveOrderRangeFinalPrices } = await import('./orderSettlement');
    return saveOrderRangeFinalPrices(...args);
  },

  submitOrderSettlement: async (...args: Parameters<typeof import('./orderSettlement').submitOrderSettlement>) => {
    const { submitOrderSettlement } = await import('./orderSettlement');
    return submitOrderSettlement(...args);
  },

  subscribeToOrders(
    callback: (sales: Sale[]) => void,
    period?: SalesPeriod,
    startDate?: Date,
    endDate?: Date
  ): Unsubscribe {
    let disposed = false;
    const snapshotUnsubscribers: Unsubscribe[] = [];

    void (async () => {
      const salonProviderId = await resolveSalonProviderIdForCurrentUser();
      if (disposed) {
        return;
      }
      if (!salonProviderId) {
        callback(sortSalesNewestFirst(mergeShowcaseSales([], null, null)));
        return;
      }

      const ordersRef = collection(db, 'orders');

      let filterStart: Date | null = null;
      let filterEnd: Date | null = null;

      if (period && period !== 'custom') {
        const range = getDateRangeForPeriod(period);
        filterStart = range.start;
        filterEnd = range.end;
      } else if (startDate && endDate) {
        filterStart = startDate;
        filterEnd = new Date(
          endDate.getFullYear(),
          endDate.getMonth(),
          endDate.getDate(),
          23,
          59,
          59,
          999
        );
      }

      const docsByField = new Map<string, Array<{ id: string; data: () => DocumentData }>>();
      const failedFields = new Set<string>();
      let emitting = false;
      let pending = false;

      const emitMerged = () => {
        if (emitting) {
          pending = true;
          return;
        }
        emitting = true;
        const docs = mergeOrderDocsById([...docsByField.values()]);
        void buildSalesFromOrderSnapshot(
          docs,
          filterStart,
          filterEnd,
          salonProviderId
        )
          .then((sales) => {
            if (!disposed) {
              callback(sortSalesNewestFirst(mergeShowcaseSales(sales, filterStart, filterEnd)));
            }
          })
          .finally(() => {
            emitting = false;
            if (pending) {
              pending = false;
              emitMerged();
            }
          });
      };

      for (const field of ORDER_SALON_QUERY_FIELDS) {
        if (disposed) {
          return;
        }
        const unsubscribe = onSnapshot(
          query(ordersRef, where(field, '==', salonProviderId)),
          (snapshot) => {
            failedFields.delete(field);
            docsByField.set(field, snapshot.docs);
            emitMerged();
          },
          (error) => {
            console.warn(`Orders subscription failed (${field}):`, error);
            docsByField.set(field, []);
            failedFields.add(field);
            if (failedFields.size >= ORDER_SALON_QUERY_FIELDS.length) {
              if (!disposed) {
                callback(sortSalesNewestFirst(mergeShowcaseSales([], filterStart, filterEnd)));
              }
              return;
            }
            emitMerged();
          }
        );
        if (disposed) {
          unsubscribe();
          return;
        }
        snapshotUnsubscribers.push(unsubscribe);
      }
    })().catch((error) => {
      console.error('Error setting up orders subscription:', error);
      if (!disposed) {
        callback(sortSalesNewestFirst(mergeShowcaseSales([], null, null)));
      }
    });

    return () => {
      disposed = true;
      snapshotUnsubscribers.forEach((unsubscribe) => unsubscribe());
    };
  },
};
