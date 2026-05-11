import { 
  collection, 
  query, 
  where, 
  getDocs, 
  orderBy,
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
  type DocumentData,
} from 'firebase/firestore';
import { db } from '../firebase';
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
  date?: string; // YYYY-MM-DD format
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

/**
 * Billable amount for one raw `items[]` row. Must stay aligned with `normalizeRawOrderItemsToSaleItems`
 * so order rollups match what readers compute (e.g. fixed lines may have `baseUnitPriceSnapshot` /
 * `finalPrice` but omit `unitPrice`/`total`).
 */
function rawOrderLineNetBillable(it: Record<string, unknown>): number {
  const row = it as Record<string, any>;
  const legacyQty = Math.max(1, Math.floor(Number(row.qty ?? row.quantity ?? 1)));
  const disc = Number(row.discount ?? 0);
  if (row.total != null && row.total !== '') {
    const t = Number(row.total);
    return Number.isFinite(t) ? Math.max(0, t) : 0;
  }
  const unit = Number(row.unitPrice ?? row.price ?? row.baseUnitPriceSnapshot ?? 0);
  const fromUnit = Math.max(0, unit * legacyQty - disc);
  if (fromUnit > 0) return fromUnit;
  const fp =
    row.finalPrice != null && row.finalPrice !== '' ? Number(row.finalPrice) : NaN;
  if (Number.isFinite(fp) && fp > 0) {
    return Math.max(0, fp * legacyQty - disc);
  }
  return 0;
}

/** Why `resolveOrderLineIndexForBookingMeta` picked an index (for debug logs). */
type OrderLineResolveReason =
  | 'empty_booking_doc_id'
  | 'empty_items'
  | 'items_bookingId_match'
  | 'order_bookingIds_index'
  | 'single_line_fallback'
  | 'unresolved_multi_line';

/**
 * Finds which `items[]` row corresponds to this Firestore booking document.
 * User-app orders often set `bookingIds: [docId]` but omit or mis-set `items[].bookingId`.
 */
function resolveOrderLineIndexForBookingMeta(
  items: Array<Record<string, unknown>>,
  bookingDocId: string,
  orderData: Record<string, unknown>
): { index: number; reason: OrderLineResolveReason; bookingIdsOnOrder: string[] } {
  const bookingIdsOnOrder = Array.isArray(orderData.bookingIds)
    ? (orderData.bookingIds as unknown[]).map((x) => String(x).trim())
    : [];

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
  console.log(`${logPrefix} start`, { orderId: id, bookingFirestoreDocId: b, explicitLineIndex: lineIndex ?? null });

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
    console.log(`${logPrefix} Using explicit lineIndex`, { idx: lineIndex });
  } else {
    console.log(`${logPrefix} Resolved line from order snapshot`, {
      resolvedIndex: meta.index,
      reason: meta.reason,
      bookingIdsOnOrder: meta.bookingIdsOnOrder,
      itemsBookingIds: (items as any[]).map((it, i) => ({ i, bookingId: it?.bookingId ?? null })),
    });
  }

  if (idx < 0 && items.length === 1) {
    idx = 0;
    console.log(`${logPrefix} Forcing idx=0 (single items[] row)`);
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
    console.log(`${logPrefix} ✅ updateDoc succeeded`, {
      orderId: id,
      itemsIndex: idx,
      resolveReason,
      bookingIdWritten: b,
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
 * After stylist sets final price on a range booking:
 * - Updates the matching `items[]` line with per-item `finalPriceStatus` etc.
 * - Recomputes order rollups only (`grandTotal`, `amountOutstanding`, `orderPriceRollupStatus`).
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

  console.log(`${logPrefix} start`, {
    orderId: id,
    bookingId,
    finalPrice,
    updatedBy: updatedBy ?? null,
    assignedStylistUid,
  });

  if (!id || !bookingId || !Number.isFinite(finalPrice) || finalPrice <= 0) {
    console.warn(`${logPrefix} Invalid args — abort`, {
      orderId: id,
      bookingId,
      finalPrice,
    });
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

  const o = snap.data() as Record<string, any>;
  const paid = Number(o.amountPaidTotal ?? 0);
  const homeFee = Number(o.homeServiceFee ?? 0);
  const extras = Number(o.subtotalExtras ?? o.specExtraFeeTotal ?? 0);
  const platformFee = Number(o.platformFee ?? 0);
  const discount = Number(o.discountTotal ?? o.discount ?? 0);
  const tax = Number(o.taxTotal ?? o.tax ?? 0);

  const items = Array.isArray(o.items) ? o.items.map((it: any) => ({ ...it })) : [];
  const lineMeta = resolveOrderLineIndexForBookingMeta(items, bookingId, o);
  const lineIdx = lineMeta.index;

  console.log(`${logPrefix} Order snapshot`, {
    orderUserId: o.userId ?? null,
    itemCount: items.length,
    bookingIdsOnOrder: lineMeta.bookingIdsOnOrder,
    itemsBookingIds: items.map((it: any, i: number) => ({ i, bookingId: it?.bookingId ?? null })),
    resolvedLineIndex: lineIdx,
    resolveReason: lineMeta.reason,
  });

  if (lineIdx < 0 && items.length > 1) {
    console.warn(
      `${logPrefix} Multi-line order: cannot match booking to a line — abort`,
      { orderId: id, bookingId, bookingIds: o.bookingIds, lineCount: items.length, reason: lineMeta.reason }
    );
    return;
  }

  if (lineIdx >= 0) {
    const line = { ...items[lineIdx] };
    line.bookingId = bookingId;
    line.pricingType = 'range';
    line.priceTypeSnapshot = line.priceTypeSnapshot || 'range';
    line.baseUnitPriceSnapshot = finalPrice;
    line.unitPrice = finalPrice;
    line.total = finalPrice;
    line.needsFinalPrice = false;
    line.finalPrice = null;
    line.finalPriceStatus = OrderItemFinalPriceStatus.PRICE_UPDATED;
    // serverTimestamp() is not allowed inside array elements; use Timestamp for line-level fields.
    line.finalPriceUpdatedAt = Timestamp.now();
    line.finalPriceUpdatedBy = updatedBy ?? null;
    delete (line as any).awaitingAdminDecision;
    delete line.qty;
    delete line.quantity;
    items[lineIdx] = line;

    const subtotalServices = items.reduce(
      (sum: number, it: any) => sum + rawOrderLineNetBillable(it as Record<string, unknown>),
      0
    );

    const grandTotal = Math.max(
      0,
      subtotalServices + homeFee + extras + platformFee + tax - discount
    );
    const amountOutstanding = Math.max(0, grandTotal - paid);

    const orderPriceRollupStatus = rollupStatusFromRawLines(items);

    const patch: Record<string, unknown> = {
      items,
      subtotalServices,
      grandTotal,
      total: grandTotal,
      amountOutstanding,
      outstandingTotal: amountOutstanding,
      remainingAmountRequired: amountOutstanding,
      orderPriceRollupStatus,
      finalPrice: deleteField(),
      finalPriceStatus: deleteField(),
      finalPriceUpdatedAt: deleteField(),
      finalPriceUpdatedBy: deleteField(),
      updatedAt: serverTimestamp(),
    };
    if (assignedStylistUid) {
      patch.stylistId = assignedStylistUid;
    }

    try {
      await updateDoc(orderRef, patch);
      console.log(`${logPrefix} ✅ updateDoc succeeded (primary line path)`, {
        orderId: id,
        bookingId,
        lineIndex: lineIdx,
        resolveReason: lineMeta.reason,
        grandTotal,
        amountOutstanding,
        orderPriceRollupStatus,
      });
    } catch (e: any) {
      console.error(`${logPrefix} ❌ updateDoc failed (primary line path)`, {
        orderId: id,
        bookingId,
        lineIndex: lineIdx,
        code: e?.code,
        message: e?.message,
      });
      throw e;
    }
    return;
  }

  // Legacy: no items[].bookingId — order-level mirror + first line (supports legacy qty on first row).
  // Note: we no longer bail when some lines have bookingId but this booking didn't match — that
  // stranded multi-line updates; single-line orders still reach here if resolve failed.
  const itemsCopy = items.length > 0 ? items : [];
  if (itemsCopy.length > 0) {
    const first = { ...itemsCopy[0] };
    const qty = Math.max(1, Number(first.qty ?? first.quantity ?? 1));
    const lineTotal = finalPrice * qty;
    first.baseUnitPriceSnapshot = finalPrice;
    first.unitPrice = finalPrice;
    first.total = lineTotal;
    first.pricingType = first.pricingType || 'range';
    first.priceTypeSnapshot = first.priceTypeSnapshot || 'range';
    first.needsFinalPrice = false;
    first.finalPrice = null;
    first.finalPriceStatus = OrderItemFinalPriceStatus.PRICE_UPDATED;
    first.finalPriceUpdatedAt = Timestamp.now();
    first.finalPriceUpdatedBy = updatedBy ?? null;
    delete (first as any).awaitingAdminDecision;
    if (qty > 1) {
      first.quantity = qty;
      first.qty = qty;
    } else {
      delete first.qty;
      delete first.quantity;
    }
    itemsCopy[0] = first;
  }

  const subtotalServices =
    itemsCopy.length > 0
      ? itemsCopy.reduce(
          (sum: number, it: any) =>
            sum + rawOrderLineNetBillable(it as Record<string, unknown>),
          0
        )
      : finalPrice;

  const grandTotal = Math.max(
    0,
    subtotalServices + homeFee + extras + platformFee + tax - discount
  );
  const amountOutstanding = Math.max(0, grandTotal - paid);
  const orderPriceRollupStatus = rollupStatusFromRawLines(itemsCopy);

  console.log(`${logPrefix} Using legacy path (lineIdx < 0 or empty items branch)`, {
    orderId: id,
    bookingId,
    itemsCopyLength: itemsCopy.length,
    resolveReason: lineMeta.reason,
  });

  const legacyPatch: Record<string, unknown> = {
    ...(itemsCopy.length > 0 ? { items: itemsCopy } : {}),
    subtotalServices,
    grandTotal,
    total: grandTotal,
    amountOutstanding,
    outstandingTotal: amountOutstanding,
    remainingAmountRequired: Math.max(0, grandTotal - paid),
    orderPriceRollupStatus,
    finalPrice: deleteField(),
    finalPriceStatus: deleteField(),
    finalPriceUpdatedAt: deleteField(),
    finalPriceUpdatedBy: deleteField(),
    updatedAt: serverTimestamp(),
  };
  if (assignedStylistUid) {
    legacyPatch.stylistId = assignedStylistUid;
  }

  try {
    await updateDoc(orderRef, legacyPatch);
    console.log(`${logPrefix} ✅ updateDoc succeeded (legacy path)`, {
      orderId: id,
      bookingId,
      grandTotal,
      amountOutstanding,
      orderPriceRollupStatus,
    });
  } catch (e: any) {
    console.error(`${logPrefix} ❌ updateDoc failed (legacy path)`, {
      orderId: id,
      bookingId,
      code: e?.code,
      message: e?.message,
    });
    throw e;
  }
}

/**
 * Convert Firestore order document to Sale type
 */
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
  
  // Extract date (YYYY-MM-DD) - preserve as-is from database
  let date: string;
  if (order.date) {
    // Use date from database as-is (no conversion)
    // If it's already YYYY-MM-DD format, use it directly
    if (typeof order.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(order.date)) {
      date = order.date;
    } else {
      // If it's a different format, try to extract YYYY-MM-DD
      const dateStr = String(order.date);
      if (dateStr.length >= 10) {
        date = dateStr.substring(0, 10);
      } else {
        // Fallback: extract from createdAt but use local date (not UTC)
        const dateObj = order.createdAt instanceof Timestamp 
          ? order.createdAt.toDate() 
          : order.createdAt instanceof Date 
            ? order.createdAt 
            : new Date(createdAt);
        // Use local date components to avoid UTC conversion issues
        const year = dateObj.getFullYear();
        const month = String(dateObj.getMonth() + 1).padStart(2, '0');
        const day = String(dateObj.getDate()).padStart(2, '0');
        date = `${year}-${month}-${day}`;
      }
    }
  } else {
    // No date field - extract from createdAt using LOCAL date (not UTC)
    const dateObj = order.createdAt instanceof Timestamp 
      ? order.createdAt.toDate() 
      : order.createdAt instanceof Date 
        ? order.createdAt 
        : new Date(createdAt);
    // Use local date components to preserve the actual date as stored
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    date = `${year}-${month}-${day}`;
  }
  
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
  const employeeName = order.employeeName || order.providerName || null;

  // Extract client information
  const clientId = order.clientId || order.userId || null;
  const clientName = order.clientName || null;

  // Extract booking ID (prefer bookingId, then appointmentId)
  const bookingId = order.bookingId || order.appointmentId || null;

  const grandTotalNum = total;

  let outstandingTotal: number;
  let paidAmount: number;

  if (order.amountOutstanding != null && order.amountPaidTotal != null) {
    outstandingTotal = Number(order.amountOutstanding);
    paidAmount = Number(order.amountPaidTotal);
  } else if (order.amountOutstanding != null) {
    outstandingTotal = Number(order.amountOutstanding);
    paidAmount = Math.max(0, grandTotalNum - outstandingTotal);
  } else if (order.amountPaidTotal != null) {
    paidAmount = Number(order.amountPaidTotal);
    outstandingTotal = Math.max(0, grandTotalNum - paidAmount);
  } else if (
    order.paymentPlanType === 'deposit_then_remaining' &&
    order.depositAmountRequired != null &&
    order.amountPaidTotal == null &&
    order.amountOutstanding == null &&
    order.outstandingTotal == null &&
    (order.paymentStatus?.toLowerCase() === 'partially_paid' ||
      order.orderStatus === 'pending_payment')
  ) {
    const dep = Number(order.depositAmountRequired);
    paidAmount = dep;
    outstandingTotal = Math.max(0, grandTotalNum - dep);
  } else if (order.outstandingTotal != null) {
    outstandingTotal = Number(order.outstandingTotal);
    paidAmount = Math.max(0, grandTotalNum - outstandingTotal);
  } else {
    let legacyStatus =
      statusMap[order.status?.toLowerCase() || order.paymentStatus?.toLowerCase() || ''] || 'paid';
    outstandingTotal = legacyStatus === 'pending' ? grandTotalNum : 0;
    paidAmount = Math.max(0, grandTotalNum - outstandingTotal);
  }

  /**
   * Deposit + cash remainder: never treat as fully paid while cash is not confirmed.
   * Some backends mistakenly set `amountPaidTotal` to `grandTotal` after the card deposit only.
   */
  const cashRemainderChosen =
    String(order.remainingSettlementMethod ?? '').toLowerCase() === 'cash';
  const cashNotConfirmed =
    order.remainingCashConfirmationStatus == null ||
    order.remainingCashConfirmationStatus === 'awaiting_stylist' ||
    (order.remainingCashConfirmationStatus !== 'received' &&
      order.remainingCashConfirmationStatus !== '');

  if (
    order.paymentPlanType === 'deposit_then_remaining' &&
    cashRemainderChosen &&
    cashNotConfirmed
  ) {
    const ao =
      order.amountOutstanding != null ? Number(order.amountOutstanding) : null;
    const ra =
      order.remainingAmountRequired != null ? Number(order.remainingAmountRequired) : null;
    const dep =
      order.depositAmountRequired != null ? Number(order.depositAmountRequired) : null;

    if (ao != null && ao > 0.005) {
      outstandingTotal = ao;
      paidAmount = Math.max(0, grandTotalNum - outstandingTotal);
    } else if (ra != null && ra > 0.005) {
      outstandingTotal = ra;
      paidAmount = Math.max(0, grandTotalNum - outstandingTotal);
    } else if (
      dep != null &&
      dep < grandTotalNum - 0.005 &&
      paidAmount >= grandTotalNum - 0.005 &&
      outstandingTotal < 0.005 &&
      (order.remainingCashConfirmationStatus === 'awaiting_stylist' ||
        order.paymentStatus?.toLowerCase() === 'partially_paid' ||
        order.orderStatus === 'pending_payment')
    ) {
      paidAmount = dep;
      outstandingTotal = Math.max(0, grandTotalNum - dep);
    }
  }

  let status: SaleStatus =
    statusMap[order.status?.toLowerCase() || order.paymentStatus?.toLowerCase() || ''] || 'paid';
  if (order.paymentStatus?.toLowerCase() === 'partially_paid') {
    status = 'pending';
  }
  if (outstandingTotal > 0.005 && status === 'paid') {
    status = 'pending';
  }

  const orderPriceRollupStatus: OrderPriceRollupStatus =
    (order.orderPriceRollupStatus as OrderPriceRollupStatus) ||
    computeOrderPriceRollupStatus(items);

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
    orderPriceRollupStatus,
    orderPaymentStatus: order.paymentStatus ?? null,
    orderPaymentPlanType: order.paymentPlanType ?? null,
    orderRemainingSettlementMethod: order.remainingSettlementMethod ?? null,
    remainingCashConfirmationStatus: order.remainingCashConfirmationStatus ?? null,
    depositAmountRequired:
      order.depositAmountRequired != null ? Number(order.depositAmountRequired) : null,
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
  const totalSales = salesList.reduce((sum, sale) => sum + sale.total, 0);
  const totalTransactions = salesList.length;
  const averageTicket = totalTransactions > 0 ? Math.round(totalSales / totalTransactions) : 0;

  const byService: Record<string, { total: number; count: number }> = {};
  const byEmployee: Record<string, { total: number; count: number }> = {};

  salesList.forEach((sale) => {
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
    const dateKey = sale.date;
    if (!daily[dateKey]) {
      daily[dateKey] = 0;
    }
    daily[dateKey] += sale.total;
  });
  return daily;
}

/**
 * Stylist confirms physical cash for the remaining balance. Updates the order rollups and
 * appends one `orderPayments` document (only on this confirmation, not when the customer selects cash).
 */
export async function confirmRemainingCashReceived(orderId: string): Promise<void> {
  const orderRef = doc(db, 'orders', orderId);
  const snap = await getDoc(orderRef);
  if (!snap.exists()) {
    throw new Error('Order not found');
  }
  const order = { id: snap.id, ...snap.data() } as OrderDocument;

  const grandTotal = Number(order.grandTotal ?? order.total ?? 0);
  const prevPaid =
    order.amountPaidTotal != null
      ? Number(order.amountPaidTotal)
      : Math.max(0, grandTotal - Number(order.amountOutstanding ?? order.outstandingTotal ?? 0));
  const outstanding =
    order.amountOutstanding != null
      ? Number(order.amountOutstanding)
      : Math.max(0, grandTotal - prevPaid);

  if (String(order.remainingSettlementMethod ?? '').toLowerCase() !== 'cash') {
    throw new Error('Remaining settlement is not cash');
  }
  if (outstanding <= 0) {
    throw new Error('No outstanding balance to confirm');
  }

  const newPaidTotal = prevPaid + outstanding;
  const payRef = doc(collection(db, 'orderPayments'));
  const ts = serverTimestamp();

  const batch = writeBatch(db);

  batch.update(orderRef, {
    remainingCashConfirmationStatus: 'received',
    amountPaidTotal: newPaidTotal,
    amountOutstanding: 0,
    remainingAmountRequired: 0,
    outstandingTotal: 0,
    paymentStatus: 'paid',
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

/** One row from root `orderPayments` (deposit, remaining_cash, etc.) */
export type OrderPaymentLedgerEntry = {
  id: string;
  orderId: string;
  amount: number;
  type: string;
  gateway?: string | null;
  status?: string | null;
  currency?: string | null;
  paidAtMs: number;
  createdAtMs: number;
};

function timestampToMs(v: unknown): number {
  if (v instanceof Timestamp) return v.toMillis();
  if (v instanceof Date) return v.getTime();
  if (typeof v === 'string') return new Date(v).getTime() || 0;
  return 0;
}

/**
 * Live list of payment records for an order (deposit vs cash remainder, etc.).
 */
export function subscribeOrderPaymentsForOrder(
  orderId: string,
  callback: (entries: OrderPaymentLedgerEntry[]) => void
): Unsubscribe {
  const q = query(collection(db, 'orderPayments'), where('orderId', '==', orderId));
  return onSnapshot(
    q,
    (snap) => {
      const entries: OrderPaymentLedgerEntry[] = snap.docs.map((d) => {
        const x = d.data() as DocumentData;
        return {
          id: d.id,
          orderId: String(x.orderId ?? ''),
          amount: Number(x.amount ?? 0),
          type: String(x.type ?? 'payment'),
          gateway: x.gateway != null ? String(x.gateway) : null,
          status: x.status != null ? String(x.status) : null,
          currency: x.currency != null ? String(x.currency) : null,
          paidAtMs: timestampToMs(x.paidAt ?? x.createdAt),
          createdAtMs: timestampToMs(x.createdAt ?? x.paidAt),
        };
      });
      entries.sort((a, b) => a.createdAtMs - b.createdAtMs);
      callback(entries);
    },
    (err) => {
      console.error('subscribeOrderPaymentsForOrder', orderId, err);
      callback([]);
    }
  );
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
      const ordersRef = collection(db, 'orders');
      
      // Fetch all orders and filter client-side for maximum flexibility
      // This works regardless of whether date is stored as Timestamp or string
      let q = query(ordersRef, orderBy('createdAt', 'desc'));
      
      try {
        const snapshot = await getDocs(q);
        const sales: Sale[] = [];
        
        // Get date range for filtering
        let filterStart: Date | null = null;
        let filterEnd: Date | null = null;
        
        if (period) {
          const range = getDateRangeForPeriod(period);
          filterStart = range.start;
          filterEnd = range.end;
        } else if (startDate && endDate) {
          filterStart = startDate;
          filterEnd = endDate;
        }
        
        snapshot.forEach((doc) => {
          try {
            const orderData = { id: doc.id, ...doc.data() } as OrderDocument;
            const sale = orderToSale(orderData, doc.id);
            
            // Apply client-side date filtering using local dates (not UTC)
            if (filterStart && filterEnd) {
              // Parse YYYY-MM-DD as local date to avoid UTC conversion
              const [year, month, day] = sale.date.split('-').map(Number);
              const saleDate = new Date(year, month - 1, day);
              
              const start = new Date(filterStart);
              start.setHours(0, 0, 0, 0);
              const end = new Date(filterEnd);
              end.setHours(23, 59, 59, 999);
              
              if (saleDate < start || saleDate > end) {
                return; // Skip this sale
              }
            }
            
            sales.push(sale);
          } catch (error) {
            console.error(`Error converting order ${doc.id} to sale:`, error);
          }
        });
        
        return sales;
      } catch (queryError) {
        // If createdAt doesn't exist, try ordering by date string
        console.warn('Could not order by createdAt, trying date field:', queryError);
        q = query(ordersRef, orderBy('date', 'desc'));
        const snapshot = await getDocs(q);
        const sales: Sale[] = [];
        
        let filterStart: Date | null = null;
        let filterEnd: Date | null = null;
        
        if (period) {
          const range = getDateRangeForPeriod(period);
          filterStart = range.start;
          filterEnd = range.end;
        } else if (startDate && endDate) {
          filterStart = startDate;
          filterEnd = endDate;
        }
        
        snapshot.forEach((doc) => {
          try {
            const orderData = { id: doc.id, ...doc.data() } as OrderDocument;
            const sale = orderToSale(orderData, doc.id);
            
            if (filterStart && filterEnd) {
              // Parse YYYY-MM-DD as local date to avoid UTC conversion
              const [year, month, day] = sale.date.split('-').map(Number);
              const saleDate = new Date(year, month - 1, day);
              
              const start = new Date(filterStart);
              start.setHours(0, 0, 0, 0);
              const end = new Date(filterEnd);
              end.setHours(23, 59, 59, 999);
              
              if (saleDate < start || saleDate > end) {
                return;
              }
            }
            
            sales.push(sale);
          } catch (error) {
            console.error(`Error converting order ${doc.id} to sale:`, error);
          }
        });
        
        return sales;
      }
    } catch (error) {
      console.error('Error fetching orders from Firestore:', error);
      // Return empty array instead of throwing to prevent UI crashes
      return [];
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

  subscribeToOrders(
    callback: (sales: Sale[]) => void,
    period?: SalesPeriod,
    startDate?: Date,
    endDate?: Date
  ): Unsubscribe {
    const ordersRef = collection(db, 'orders');
    
    // Get date range for filtering
    let filterStart: Date | null = null;
    let filterEnd: Date | null = null;
    
    if (period) {
      const range = getDateRangeForPeriod(period);
      filterStart = range.start;
      filterEnd = range.end;
    } else if (startDate && endDate) {
      filterStart = startDate;
      filterEnd = endDate;
    }
    
    // Subscribe to all orders and filter client-side
    let q = query(ordersRef, orderBy('createdAt', 'desc'));
    
    return onSnapshot(
      q,
      (snapshot) => {
        const sales: Sale[] = [];
        snapshot.forEach((doc) => {
          try {
            const orderData = { id: doc.id, ...doc.data() } as OrderDocument;
            const sale = orderToSale(orderData, doc.id);
            
            // Apply client-side date filtering using local dates (not UTC)
            if (filterStart && filterEnd) {
              // Parse YYYY-MM-DD as local date to avoid UTC conversion
              const [year, month, day] = sale.date.split('-').map(Number);
              const saleDate = new Date(year, month - 1, day);
              
              const start = new Date(filterStart);
              start.setHours(0, 0, 0, 0);
              const end = new Date(filterEnd);
              end.setHours(23, 59, 59, 999);
              
              if (saleDate < start || saleDate > end) {
                return; // Skip this sale
              }
            }
            
            sales.push(sale);
          } catch (error) {
            console.error(`Error converting order ${doc.id} to sale:`, error);
          }
        });
        callback(sales);
      },
      (error) => {
        console.error('Error in orders subscription:', error);
        // Try with date field if createdAt fails
        try {
          q = query(ordersRef, orderBy('date', 'desc'));
          return onSnapshot(
            q,
            (snapshot) => {
              const sales: Sale[] = [];
              snapshot.forEach((doc) => {
                try {
                  const orderData = { id: doc.id, ...doc.data() } as OrderDocument;
                  const sale = orderToSale(orderData, doc.id);
                  
                  if (filterStart && filterEnd) {
                    // Parse YYYY-MM-DD as local date to avoid UTC conversion
                    const [year, month, day] = sale.date.split('-').map(Number);
                    const saleDate = new Date(year, month - 1, day);
                    
                    const start = new Date(filterStart);
                    start.setHours(0, 0, 0, 0);
                    const end = new Date(filterEnd);
                    end.setHours(23, 59, 59, 999);
                    
                    if (saleDate < start || saleDate > end) {
                      return;
                    }
                  }
                  
                  sales.push(sale);
                } catch (error) {
                  console.error(`Error converting order ${doc.id} to sale:`, error);
                }
              });
              callback(sales);
            },
            (error) => {
              console.error('Error in orders subscription (date fallback):', error);
              callback([]);
            }
          );
        } catch (fallbackError) {
          console.error('Both createdAt and date ordering failed:', fallbackError);
          callback([]);
        }
      }
    );
  },
};
