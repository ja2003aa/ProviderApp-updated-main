"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.salesFirebaseApi = void 0;
exports.linkBookingToOrderDocument = linkBookingToOrderDocument;
exports.reconcileOrderFromLinkedBookings = reconcileOrderFromLinkedBookings;
exports.syncOrderAfterStylistFinalPrice = syncOrderAfterStylistFinalPrice;
exports.summarizeSalesList = summarizeSalesList;
exports.dailyTotalsFromSalesList = dailyTotalsFromSalesList;
exports.confirmRemainingCashReceived = confirmRemainingCashReceived;
exports.subscribeOrderPaymentsForOrder = subscribeOrderPaymentsForOrder;
const firestore_1 = require("firebase/firestore");
const firebase_1 = require("../firebase");
const finalPriceStatus_1 = require("../constants/finalPriceStatus");
const orderItemFinalPrice_1 = require("../constants/orderItemFinalPrice");
const orderPricing_1 = require("./orderPricing");
const reconcileOrderFromBookings_1 = require("./reconcileOrderFromBookings");
function toIsoStringOrNull(v) {
    if (v == null)
        return null;
    if (v instanceof firestore_1.Timestamp)
        return v.toDate().toISOString();
    if (v instanceof Date)
        return v.toISOString();
    if (typeof v === 'string')
        return v;
    return null;
}
function migrateRawToOrderItemFinalPriceStatus(raw, pricingType, needsFinalPrice, lineFinalPrice) {
    const s = typeof raw === 'string' ? raw.trim() : '';
    if (s === orderItemFinalPrice_1.OrderItemFinalPriceStatus.NOT_NEEDED ||
        s === orderItemFinalPrice_1.OrderItemFinalPriceStatus.AWAITING_ADMIN_DECISION ||
        s === orderItemFinalPrice_1.OrderItemFinalPriceStatus.PRICE_UPDATED ||
        s === orderItemFinalPrice_1.OrderItemFinalPriceStatus.FINALIZED) {
        return s;
    }
    if (s === 'price_updated' || s === finalPriceStatus_1.FinalPriceStatus.PRICE_UPDATED) {
        return orderItemFinalPrice_1.OrderItemFinalPriceStatus.PRICE_UPDATED;
    }
    if (s === 'final_price_done_by_admin' || s === finalPriceStatus_1.FinalPriceStatus.FINAL_PRICE_DONE_BY_ADMIN) {
        return orderItemFinalPrice_1.OrderItemFinalPriceStatus.FINALIZED;
    }
    if (s === 'awaiting_admin_decision' || s === finalPriceStatus_1.FinalPriceStatus.AWAITING_ADMIN_DECISION) {
        return orderItemFinalPrice_1.OrderItemFinalPriceStatus.AWAITING_ADMIN_DECISION;
    }
    if (s === 'pending_line_final') {
        return orderItemFinalPrice_1.OrderItemFinalPriceStatus.NOT_NEEDED;
    }
    if (pricingType === 'fixed') {
        return orderItemFinalPrice_1.OrderItemFinalPriceStatus.NOT_NEEDED;
    }
    if (needsFinalPrice) {
        return orderItemFinalPrice_1.OrderItemFinalPriceStatus.NOT_NEEDED;
    }
    if (lineFinalPrice != null && Number.isFinite(lineFinalPrice)) {
        return orderItemFinalPrice_1.OrderItemFinalPriceStatus.FINALIZED;
    }
    return orderItemFinalPrice_1.OrderItemFinalPriceStatus.NOT_NEEDED;
}
/**
 * Maps Firestore lines to app SaleItems. Legacy `quantity` / `qty` > 1 is expanded
 * into multiple one-unit lines so the app never models quantity on a single row.
 */
function normalizeRawOrderItemsToSaleItems(rawItems, orderDocId, legacyOrderFinalPrice) {
    if (!rawItems?.length)
        return [];
    const out = [];
    let globalIdx = 0;
    for (const item of rawItems) {
        const legacyQty = Math.max(1, Math.floor(Number(item.qty ?? item.quantity ?? 1)));
        const unit = Number(item.unitPrice ?? item.price ?? item.baseUnitPriceSnapshot ?? 0);
        const disc = Number(item.discount ?? 0);
        const lineNetTotal = item.total != null ? Number(item.total) : unit * legacyQty - disc;
        const perLineTotal = legacyQty > 0 ? lineNetTotal / legacyQty : lineNetTotal;
        const perLineDiscount = legacyQty > 0 ? disc / legacyQty : disc;
        const pricingType = item.pricingType === 'range' || item.priceTypeSnapshot === 'range'
            ? 'range'
            : 'fixed';
        const mergedStatusRaw = item.finalPriceStatus != null && String(item.finalPriceStatus).trim() !== ''
            ? item.finalPriceStatus
            : legacyOrderFinalPrice?.finalPriceStatus ?? null;
        const finalRaw = item.finalPrice !== undefined ? item.finalPrice : legacyOrderFinalPrice?.finalPrice;
        const finalPriceNum = finalRaw !== undefined && finalRaw !== null && finalRaw !== ''
            ? Number(finalRaw)
            : null;
        const mergedUpdatedAt = item.finalPriceUpdatedAt != null
            ? item.finalPriceUpdatedAt
            : legacyOrderFinalPrice?.finalPriceUpdatedAt ?? null;
        const mergedUpdatedBy = item.finalPriceUpdatedBy != null && String(item.finalPriceUpdatedBy) !== ''
            ? item.finalPriceUpdatedBy
            : legacyOrderFinalPrice?.finalPriceUpdatedBy ?? null;
        let needsFinalPrice = item.needsFinalPrice === true;
        if (item.needsFinalPrice === undefined) {
            if (pricingType === 'fixed') {
                needsFinalPrice = false;
            }
            else {
                const rs = String(mergedStatusRaw ?? '');
                const hasProgress = rs === 'price_updated' ||
                    rs === finalPriceStatus_1.FinalPriceStatus.PRICE_UPDATED ||
                    rs === 'final_price_done_by_admin' ||
                    rs === finalPriceStatus_1.FinalPriceStatus.FINAL_PRICE_DONE_BY_ADMIN ||
                    rs === orderItemFinalPrice_1.OrderItemFinalPriceStatus.AWAITING_ADMIN_DECISION ||
                    rs === orderItemFinalPrice_1.OrderItemFinalPriceStatus.PRICE_UPDATED ||
                    rs === orderItemFinalPrice_1.OrderItemFinalPriceStatus.FINALIZED ||
                    finalPriceNum != null;
                needsFinalPrice = !hasProgress;
            }
        }
        const itemFpStatus = migrateRawToOrderItemFinalPriceStatus(mergedStatusRaw, pricingType, needsFinalPrice, Number.isFinite(finalPriceNum) ? finalPriceNum : null);
        const baseId = item.id || `item_${orderDocId}_${globalIdx}`;
        for (let q = 0; q < legacyQty; q++) {
            out.push({
                id: legacyQty > 1 ? `${baseId}__${q}` : baseId,
                type: (item.type || 'service'),
                name: item.name ||
                    item.serviceName ||
                    item.productName ||
                    item.serviceNameSnapshot ||
                    'عنصر',
                unitPrice: unit,
                discount: legacyQty > 1 ? perLineDiscount : disc,
                total: perLineTotal,
                pricingType,
                needsFinalPrice,
                finalPrice: Number.isFinite(finalPriceNum) ? finalPriceNum : null,
                finalPriceStatus: itemFpStatus,
                finalPriceUpdatedAt: toIsoStringOrNull(mergedUpdatedAt),
                finalPriceUpdatedBy: mergedUpdatedBy != null ? String(mergedUpdatedBy) : null,
                bookingId: item.bookingId ?? null,
            });
            globalIdx++;
        }
    }
    return out;
}
function mapServicesOrProductsToSaleItems(rows, orderDocId, prefix) {
    const synthetic = rows.map((row, index) => ({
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
function rollupStatusFromRawLines(lines) {
    const pseudo = normalizeRawOrderItemsToSaleItems(lines, '_', null);
    return (0, orderPricing_1.computeOrderPriceRollupStatus)(pseudo);
}
/**
 * Billable amount for one raw `items[]` row. Must stay aligned with `normalizeRawOrderItemsToSaleItems`
 * so order rollups match what readers compute (e.g. fixed lines may have `baseUnitPriceSnapshot` /
 * `finalPrice` but omit `unitPrice`/`total`).
 */
function rawOrderLineNetBillable(it) {
    const row = it;
    const legacyQty = Math.max(1, Math.floor(Number(row.qty ?? row.quantity ?? 1)));
    const disc = Number(row.discount ?? 0);
    if (row.total != null && row.total !== '') {
        const t = Number(row.total);
        return Number.isFinite(t) ? Math.max(0, t) : 0;
    }
    const unit = Number(row.unitPrice ?? row.price ?? row.baseUnitPriceSnapshot ?? 0);
    const fromUnit = Math.max(0, unit * legacyQty - disc);
    if (fromUnit > 0)
        return fromUnit;
    const fp = row.finalPrice != null && row.finalPrice !== '' ? Number(row.finalPrice) : NaN;
    if (Number.isFinite(fp) && fp > 0) {
        return Math.max(0, fp * legacyQty - disc);
    }
    return 0;
}
/**
 * Finds which `items[]` row corresponds to this Firestore booking document.
 * User-app orders often set `bookingIds: [docId]` but omit or mis-set `items[].bookingId`.
 */
function resolveOrderLineIndexForBookingMeta(items, bookingDocId, orderData) {
    const bookingIdsOnOrder = Array.isArray(orderData.bookingIds)
        ? orderData.bookingIds.map((x) => String(x).trim())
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
function positiveNumber(value) {
    if (value == null || value === '')
        return null;
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : null;
}
/** Billable final amount stored on a booking doc (explicit finalPrice or locked snapshot). */
function resolveBookingLineFinalPrice(booking) {
    const fromFinal = positiveNumber(booking.finalPrice);
    if (fromFinal != null)
        return fromFinal;
    const status = String(booking.finalPriceStatus ?? '').trim();
    if (status === finalPriceStatus_1.FinalPriceStatus.PRICE_UPDATED ||
        status === finalPriceStatus_1.FinalPriceStatus.FINAL_PRICE_DONE_BY_ADMIN ||
        status === orderItemFinalPrice_1.OrderItemFinalPriceStatus.FINALIZED ||
        status === 'finalized') {
        return positiveNumber(booking.baseUnitPriceSnapshot);
    }
    return null;
}
async function fetchBookingsByIds(ids) {
    const map = new Map();
    const unique = [...new Set(ids.map((id) => String(id).trim()).filter(Boolean))];
    await Promise.all(unique.map(async (id) => {
        try {
            const snap = await (0, firestore_1.getDoc)((0, firestore_1.doc)(firebase_1.db, 'bookings', id));
            if (snap.exists()) {
                map.set(id, { id, ...snap.data() });
            }
        }
        catch (e) {
            console.warn('[fetchBookingsByIds] failed for', id, e);
        }
    }));
    return map;
}
/**
 * Apply each linked booking's final price to its order line, then callers recompute rollups.
 * Supports multi-booking orders (group appointments) via `order.bookingIds` index alignment.
 */
function applyBookingsFinalPricesToOrderItems(items, orderData, bookingsById, opts) {
    const bookingIdsOnOrder = Array.isArray(orderData.bookingIds)
        ? orderData.bookingIds.map((x) => String(x).trim()).filter(Boolean)
        : [];
    let next = items.map((it) => ({ ...it }));
    if (bookingIdsOnOrder.length > 0 && bookingIdsOnOrder.length === next.length) {
        next = next.map((line, i) => ({
            ...line,
            bookingId: bookingIdsOnOrder[i] || line.bookingId,
        }));
    }
    const idsToApply = bookingIdsOnOrder.length > 0 ? bookingIdsOnOrder : [...bookingsById.keys()];
    for (const bId of idsToApply) {
        let booking = bookingsById.get(bId);
        if (!booking && opts?.touchBookingId !== bId)
            continue;
        if (opts?.touchBookingId === bId && opts.touchFinalPrice != null) {
            booking = {
                ...(booking ?? { id: bId }),
                finalPrice: opts.touchFinalPrice,
                finalPriceStatus: finalPriceStatus_1.FinalPriceStatus.FINAL_PRICE_DONE_BY_ADMIN,
            };
        }
        if (!booking)
            continue;
        const amount = resolveBookingLineFinalPrice(booking);
        if (amount == null)
            continue;
        const { index } = resolveOrderLineIndexForBookingMeta(next, bId, orderData);
        const lineIdx = index >= 0 ? index : next.length === 1 ? 0 : -1;
        if (lineIdx < 0)
            continue;
        const line = { ...next[lineIdx] };
        line.bookingId = bId;
        line.pricingType = line.pricingType || 'range';
        line.priceTypeSnapshot = line.priceTypeSnapshot || booking.priceTypeSnapshot || 'range';
        line.baseUnitPriceSnapshot = amount;
        line.unitPrice = amount;
        line.total = amount;
        line.needsFinalPrice = false;
    line.finalPrice = amount;
    line.finalPriceStatus = orderItemFinalPrice_1.OrderItemFinalPriceStatus.FINALIZED;
    line.finalPriceUpdatedAt = firestore_1.Timestamp.now();
    line.finalPriceUpdatedBy = opts?.updatedBy ?? booking.finalPriceUpdatedBy ?? null;
    line.priceDisplaySnapshot = String(amount);
    delete line.awaitingAdminDecision;
        delete line.qty;
        delete line.quantity;
        next[lineIdx] = line;
    }
    return next;
}
function computeOrderRollupPatch(items, orderData, assignedStylistUid) {
    const rollup = (0, reconcileOrderFromBookings_1.buildOrderRollupFields)(items, orderData, {
        assignedStylistUid,
        orderPriceRollupStatus: rollupStatusFromRawLines(items),
    });
    return {
        ...rollup,
        finalPrice: (0, firestore_1.deleteField)(),
        finalPriceStatus: (0, firestore_1.deleteField)(),
        finalPriceUpdatedAt: (0, firestore_1.deleteField)(),
        finalPriceUpdatedBy: (0, firestore_1.deleteField)(),
        updatedAt: (0, firestore_1.serverTimestamp)(),
    };
}
function resolveOrderLineIndexForBooking(items, bookingDocId, orderData) {
    return resolveOrderLineIndexForBookingMeta(items, bookingDocId, orderData).index;
}
/**
 * After a booking document is created, persist its Firestore doc id on the matching order line
 * and on `bookingIds` so `syncOrderAfterStylistFinalPrice` can resolve the line reliably.
 */
async function linkBookingToOrderDocument(orderId, bookingFirestoreDocId, lineIndex) {
    const logPrefix = '[linkBookingToOrderDocument]';
    const id = orderId?.trim();
    const b = bookingFirestoreDocId?.trim();
    console.log(`${logPrefix} start`, { orderId: id, bookingFirestoreDocId: b, explicitLineIndex: lineIndex ?? null });
    if (!id || !b) {
        console.warn(`${logPrefix} Missing orderId or bookingFirestoreDocId — abort`);
        return;
    }
    const orderRef = (0, firestore_1.doc)(firebase_1.db, 'orders', id);
    let snap;
    try {
        snap = await (0, firestore_1.getDoc)(orderRef);
    }
    catch (e) {
        console.error(`${logPrefix} getDoc failed`, e);
        throw e;
    }
    if (!snap.exists()) {
        console.warn(`${logPrefix} Order doc not found — abort`, { orderId: id });
        return;
    }
    const o = snap.data();
    const items = Array.isArray(o.items) ? o.items : [];
    const meta = resolveOrderLineIndexForBookingMeta(items, b, o);
    let idx = lineIndex !== undefined && lineIndex >= 0 ? lineIndex : meta.index;
    const resolveReason = lineIndex !== undefined && lineIndex >= 0 ? 'explicit_lineIndex' : meta.reason;
    if (lineIndex !== undefined && lineIndex >= 0) {
        console.log(`${logPrefix} Using explicit lineIndex`, { idx: lineIndex });
    }
    else {
        console.log(`${logPrefix} Resolved line from order snapshot`, {
            resolvedIndex: meta.index,
            reason: meta.reason,
            bookingIdsOnOrder: meta.bookingIdsOnOrder,
            itemsBookingIds: items.map((it, i) => ({ i, bookingId: it?.bookingId ?? null })),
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
        await (0, firestore_1.updateDoc)(orderRef, {
            [`items.${idx}.bookingId`]: b,
            bookingIds: (0, firestore_1.arrayUnion)(b),
            updatedAt: (0, firestore_1.serverTimestamp)(),
        });
        console.log(`${logPrefix} ✅ updateDoc succeeded`, {
            orderId: id,
            itemsIndex: idx,
            resolveReason,
            bookingIdWritten: b,
        });
    }
    catch (e) {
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
 * Atomically rebuild order pricing from all linked bookings (group-order safe).
 */
async function reconcileOrderFromLinkedBookings(orderId, options) {
    const logPrefix = '[reconcileOrderFromLinkedBookings]';
    const id = orderId?.trim();
    if (!id) {
        console.warn(`${logPrefix} Missing orderId — abort`);
        return;
    }
    const orderRef = (0, firestore_1.doc)(firebase_1.db, 'orders', id);
    const touchBookingId = options?.touchBookingId?.trim() || null;
    const touchFinalPrice = options?.touchFinalPrice;
    const updatedBy = options?.updatedBy ?? null;
    const assignedStylistUid = options?.assignedStylistUid?.trim() || null;
    try {
        await (0, firestore_1.runTransaction)(firebase_1.db, async (tx) => {
            const orderSnap = await tx.get(orderRef);
            if (!orderSnap.exists()) {
                console.warn(`${logPrefix} Order not found — abort`, { orderId: id });
                return;
            }
            const o = orderSnap.data();
            const bookingIds = (0, reconcileOrderFromBookings_1.collectBookingIdsForOrder)(o, touchBookingId);
            const items0 = Array.isArray(o.items) ? o.items.map((it) => ({ ...it })) : [];
            const bookingsById = new Map();
            for (const bId of bookingIds) {
                const bRef = (0, firestore_1.doc)(firebase_1.db, 'bookings', bId);
                const bSnap = await tx.get(bRef);
                if (bSnap.exists()) {
                    bookingsById.set(bId, { id: bId, ...bSnap.data() });
                }
            }
            let items = (0, reconcileOrderFromBookings_1.reconcileOrderItemsFromBookings)(items0, o, bookingsById, {
                updatedBy,
                touchBookingId: touchBookingId ?? undefined,
                touchFinalPrice,
                lineUpdatedAt: new Date(),
            });
            if (items.length === 1 &&
                bookingIds.length <= 1 &&
                touchBookingId &&
                touchFinalPrice != null &&
                Number.isFinite(touchFinalPrice) &&
                touchFinalPrice > 0) {
                const line = { ...items[0] };
                line.bookingId = touchBookingId;
                line.baseUnitPriceSnapshot = touchFinalPrice;
                line.unitPrice = touchFinalPrice;
                line.total = touchFinalPrice;
                line.pricingType = line.pricingType || 'range';
                line.priceTypeSnapshot = line.priceTypeSnapshot || 'range';
                line.needsFinalPrice = false;
                line.finalPrice = touchFinalPrice;
                line.finalPriceStatus = orderItemFinalPrice_1.OrderItemFinalPriceStatus.FINALIZED;
                line.finalPriceUpdatedAt = new Date();
                line.finalPriceUpdatedBy = updatedBy;
                line.priceDisplaySnapshot = String(touchFinalPrice);
                delete line.awaitingAdminDecision;
                delete line.qty;
                delete line.quantity;
                items = [line];
            }
            const patch = computeOrderRollupPatch(items, o, assignedStylistUid);
            tx.update(orderRef, patch);
        });
    }
    catch (e) {
        console.error(`${logPrefix} ❌ transaction failed`, {
            orderId: id,
            code: e?.code,
            message: e?.message,
        });
        throw e;
    }
}
/**
 * After stylist sets final price — delegates to full order reconciliation.
 */
async function syncOrderAfterStylistFinalPrice(orderId, options) {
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
    await reconcileOrderFromLinkedBookings(id, {
        touchBookingId: bookingId,
        touchFinalPrice: finalPrice,
        updatedBy,
        assignedStylistUid,
    });
}
/**
 * Convert Firestore order document to Sale type
 */
function orderToSale(order, orderDocId) {
    let items = [];
    if (order.items && Array.isArray(order.items)) {
        items = normalizeRawOrderItemsToSaleItems(order.items, orderDocId, {
            finalPrice: order.finalPrice,
            finalPriceStatus: order.finalPriceStatus,
            finalPriceUpdatedAt: order.finalPriceUpdatedAt,
            finalPriceUpdatedBy: order.finalPriceUpdatedBy,
        });
    }
    else if (order.services && Array.isArray(order.services)) {
        items = mapServicesOrProductsToSaleItems(order.services, orderDocId, 'service');
    }
    else if (order.products && Array.isArray(order.products)) {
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
                finalPriceStatus: orderItemFinalPrice_1.OrderItemFinalPriceStatus.NOT_NEEDED,
                finalPriceUpdatedAt: null,
                finalPriceUpdatedBy: null,
                bookingId: null,
            },
        ];
    }
    const subtotal = order.subtotal ?? items.reduce((sum, item) => sum + item.total, 0);
    const discount = order.discount || 0;
    const tax = order.tax || 0;
    const extraFee = order.extraFee || order.specExtraFeeTotal || 0;
    const lineTotal = order.total || (subtotal + extraFee - discount + tax);
    const total = order.grandTotal != null ? Number(order.grandTotal) : Number(lineTotal);
    // Extract dates
    let createdAt;
    if (order.createdAt) {
        if (order.createdAt instanceof firestore_1.Timestamp) {
            createdAt = order.createdAt.toDate().toISOString();
        }
        else if (order.createdAt instanceof Date) {
            createdAt = order.createdAt.toISOString();
        }
        else {
            createdAt = order.createdAt;
        }
    }
    else {
        createdAt = new Date().toISOString();
    }
    // Extract date (YYYY-MM-DD) - preserve as-is from database
    let date;
    if (order.date) {
        // Use date from database as-is (no conversion)
        // If it's already YYYY-MM-DD format, use it directly
        if (typeof order.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(order.date)) {
            date = order.date;
        }
        else {
            // If it's a different format, try to extract YYYY-MM-DD
            const dateStr = String(order.date);
            if (dateStr.length >= 10) {
                date = dateStr.substring(0, 10);
            }
            else {
                // Fallback: extract from createdAt but use local date (not UTC)
                const dateObj = order.createdAt instanceof firestore_1.Timestamp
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
    }
    else {
        // No date field - extract from createdAt using LOCAL date (not UTC)
        const dateObj = order.createdAt instanceof firestore_1.Timestamp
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
    const paymentMethodMap = {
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
    const statusMap = {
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
    const clientName = order.clientName || order.clientNameSnapshot || null;
    // Extract booking ID (prefer bookingId, then appointmentId)
    const bookingId = order.bookingId || order.appointmentId || null;
    const grandTotalNum = total;
    let outstandingTotal;
    let paidAmount;
    if (order.amountOutstanding != null && order.amountPaidTotal != null) {
        outstandingTotal = Number(order.amountOutstanding);
        paidAmount = Number(order.amountPaidTotal);
    }
    else if (order.amountOutstanding != null) {
        outstandingTotal = Number(order.amountOutstanding);
        paidAmount = Math.max(0, grandTotalNum - outstandingTotal);
    }
    else if (order.amountPaidTotal != null) {
        paidAmount = Number(order.amountPaidTotal);
        outstandingTotal = Math.max(0, grandTotalNum - paidAmount);
    }
    else if (order.paymentPlanType === 'deposit_then_remaining' &&
        order.depositAmountRequired != null &&
        order.amountPaidTotal == null &&
        order.amountOutstanding == null &&
        order.outstandingTotal == null &&
        (order.paymentStatus?.toLowerCase() === 'partially_paid' ||
            order.orderStatus === 'pending_payment')) {
        const dep = Number(order.depositAmountRequired);
        paidAmount = dep;
        outstandingTotal = Math.max(0, grandTotalNum - dep);
    }
    else if (order.outstandingTotal != null) {
        outstandingTotal = Number(order.outstandingTotal);
        paidAmount = Math.max(0, grandTotalNum - outstandingTotal);
    }
    else {
        let legacyStatus = statusMap[order.status?.toLowerCase() || order.paymentStatus?.toLowerCase() || ''] || 'paid';
        outstandingTotal = legacyStatus === 'pending' ? grandTotalNum : 0;
        paidAmount = Math.max(0, grandTotalNum - outstandingTotal);
    }
    /**
     * Deposit + cash remainder: never treat as fully paid while cash is not confirmed.
     * Some backends mistakenly set `amountPaidTotal` to `grandTotal` after the card deposit only.
     */
    const cashRemainderChosen = String(order.remainingSettlementMethod ?? '').toLowerCase() === 'cash';
    const cashNotConfirmed = order.remainingCashConfirmationStatus == null ||
        order.remainingCashConfirmationStatus === 'awaiting_stylist' ||
        (order.remainingCashConfirmationStatus !== 'received' &&
            order.remainingCashConfirmationStatus !== '');
    if (order.paymentPlanType === 'deposit_then_remaining' &&
        cashRemainderChosen &&
        cashNotConfirmed) {
        const ao = order.amountOutstanding != null ? Number(order.amountOutstanding) : null;
        const ra = order.remainingAmountRequired != null ? Number(order.remainingAmountRequired) : null;
        const dep = order.depositAmountRequired != null ? Number(order.depositAmountRequired) : null;
        if (ao != null && ao > 0.005) {
            outstandingTotal = ao;
            paidAmount = Math.max(0, grandTotalNum - outstandingTotal);
        }
        else if (ra != null && ra > 0.005) {
            outstandingTotal = ra;
            paidAmount = Math.max(0, grandTotalNum - outstandingTotal);
        }
        else if (dep != null &&
            dep < grandTotalNum - 0.005 &&
            paidAmount >= grandTotalNum - 0.005 &&
            outstandingTotal < 0.005 &&
            (order.remainingCashConfirmationStatus === 'awaiting_stylist' ||
                order.paymentStatus?.toLowerCase() === 'partially_paid' ||
                order.orderStatus === 'pending_payment')) {
            paidAmount = dep;
            outstandingTotal = Math.max(0, grandTotalNum - dep);
        }
    }
    let status = statusMap[order.status?.toLowerCase() || order.paymentStatus?.toLowerCase() || ''] || 'paid';
    if (order.paymentStatus?.toLowerCase() === 'partially_paid') {
        status = 'pending';
    }
    if (outstandingTotal > 0.005 && status === 'paid') {
        status = 'pending';
    }
    const orderPriceRollupStatus = order.orderPriceRollupStatus ||
        (0, orderPricing_1.computeOrderPriceRollupStatus)(items);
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
        time: order.time || order.startTime || null,
        orderPriceRollupStatus,
        orderPaymentStatus: order.paymentStatus ?? null,
        orderPaymentPlanType: order.paymentPlanType ?? null,
        orderRemainingSettlementMethod: order.remainingSettlementMethod ?? null,
        remainingCashConfirmationStatus: order.remainingCashConfirmationStatus ?? null,
        depositAmountRequired: order.depositAmountRequired != null ? Number(order.depositAmountRequired) : null,
    };
}
/**
 * Get date range for period filter
 */
function getDateRangeForPeriod(period) {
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
function summarizeSalesList(salesList) {
    const totalSales = salesList.reduce((sum, sale) => sum + sale.total, 0);
    const totalTransactions = salesList.length;
    const averageTicket = totalTransactions > 0 ? Math.round(totalSales / totalTransactions) : 0;
    const byService = {};
    const byEmployee = {};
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
function dailyTotalsFromSalesList(salesList) {
    const daily = {};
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
async function confirmRemainingCashReceived(orderId) {
    const orderRef = (0, firestore_1.doc)(firebase_1.db, 'orders', orderId);
    const snap = await (0, firestore_1.getDoc)(orderRef);
    if (!snap.exists()) {
        throw new Error('Order not found');
    }
    const order = { id: snap.id, ...snap.data() };
    const grandTotal = Number(order.grandTotal ?? order.total ?? 0);
    const prevPaid = order.amountPaidTotal != null
        ? Number(order.amountPaidTotal)
        : Math.max(0, grandTotal - Number(order.amountOutstanding ?? order.outstandingTotal ?? 0));
    const outstanding = order.amountOutstanding != null
        ? Number(order.amountOutstanding)
        : Math.max(0, grandTotal - prevPaid);
    if (outstanding <= 0) {
        throw new Error('No outstanding balance to confirm');
    }
    const newPaidTotal = prevPaid + outstanding;
    const payRef = (0, firestore_1.doc)((0, firestore_1.collection)(firebase_1.db, 'orderPayments'));
    const ts = (0, firestore_1.serverTimestamp)();
    const batch = (0, firestore_1.writeBatch)(firebase_1.db);
    batch.update(orderRef, {
        remainingSettlementMethod: 'cash',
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
        paymentIds: (0, firestore_1.arrayUnion)(payRef.id),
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
function timestampToMs(v) {
    if (v instanceof firestore_1.Timestamp)
        return v.toMillis();
    if (v instanceof Date)
        return v.getTime();
    if (typeof v === 'string')
        return new Date(v).getTime() || 0;
    return 0;
}
/**
 * Live list of payment records for an order (deposit vs cash remainder, etc.).
 */
function subscribeOrderPaymentsForOrder(orderId, callback) {
    const q = (0, firestore_1.query)((0, firestore_1.collection)(firebase_1.db, 'orderPayments'), (0, firestore_1.where)('orderId', '==', orderId));
    return (0, firestore_1.onSnapshot)(q, (snap) => {
        const entries = snap.docs.map((d) => {
            const x = d.data();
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
    }, (err) => {
        console.error('subscribeOrderPaymentsForOrder', orderId, err);
        callback([]);
    });
}
/**
 * Firebase API for sales/orders
 */
exports.salesFirebaseApi = {
    /**
     * List sales/orders from Firestore
     */
    async listSales(period, startDate, endDate) {
        try {
            const ordersRef = (0, firestore_1.collection)(firebase_1.db, 'orders');
            // Fetch all orders and filter client-side for maximum flexibility
            // This works regardless of whether date is stored as Timestamp or string
            let q = (0, firestore_1.query)(ordersRef, (0, firestore_1.orderBy)('createdAt', 'desc'));
            try {
                const snapshot = await (0, firestore_1.getDocs)(q);
                const sales = [];
                // Get date range for filtering
                let filterStart = null;
                let filterEnd = null;
                if (period) {
                    const range = getDateRangeForPeriod(period);
                    filterStart = range.start;
                    filterEnd = range.end;
                }
                else if (startDate && endDate) {
                    filterStart = startDate;
                    filterEnd = endDate;
                }
                snapshot.forEach((doc) => {
                    try {
                        const orderData = { id: doc.id, ...doc.data() };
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
                    }
                    catch (error) {
                        console.error(`Error converting order ${doc.id} to sale:`, error);
                    }
                });
                return sales;
            }
            catch (queryError) {
                // If createdAt doesn't exist, try ordering by date string
                console.warn('Could not order by createdAt, trying date field:', queryError);
                q = (0, firestore_1.query)(ordersRef, (0, firestore_1.orderBy)('date', 'desc'));
                const snapshot = await (0, firestore_1.getDocs)(q);
                const sales = [];
                let filterStart = null;
                let filterEnd = null;
                if (period) {
                    const range = getDateRangeForPeriod(period);
                    filterStart = range.start;
                    filterEnd = range.end;
                }
                else if (startDate && endDate) {
                    filterStart = startDate;
                    filterEnd = endDate;
                }
                snapshot.forEach((doc) => {
                    try {
                        const orderData = { id: doc.id, ...doc.data() };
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
                    }
                    catch (error) {
                        console.error(`Error converting order ${doc.id} to sale:`, error);
                    }
                });
                return sales;
            }
        }
        catch (error) {
            console.error('Error fetching orders from Firestore:', error);
            // Return empty array instead of throwing to prevent UI crashes
            return [];
        }
    },
    /**
     * Get sales summary
     */
    async getSummary(period, startDate, endDate) {
        const salesList = await this.listSales(period, startDate, endDate);
        return summarizeSalesList(salesList);
    },
    /**
     * Get daily sales breakdown
     */
    async getDailySales(period, startDate, endDate) {
        const salesList = await this.listSales(period, startDate, endDate);
        return dailyTotalsFromSalesList(salesList);
    },
    /**
     * Add a new sale/order to Firestore
     */
    async addSale(sale) {
        try {
            const now = new Date();
            // Use local date components to avoid UTC conversion
            const year = now.getFullYear();
            const month = String(now.getMonth() + 1).padStart(2, '0');
            const day = String(now.getDate()).padStart(2, '0');
            const dateStr = `${year}-${month}-${day}`;
            const itemsForWrite = (0, orderPricing_1.completeSaleItemsForOrderWrite)(sale.items);
            // Convert Sale to OrderDocument format (no root finalPrice* — only line + rollup)
            const orderData = {
                userId: sale.clientId || undefined,
                clientId: sale.clientId || undefined,
                clientName: sale.clientName || undefined,
                appointmentId: sale.appointmentId || undefined,
                bookingId: sale.bookingId || sale.appointmentId || undefined,
                orderPriceRollupStatus: sale.orderPriceRollupStatus || (0, orderPricing_1.computeOrderPriceRollupStatus)(itemsForWrite),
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
                createdAt: (0, firestore_1.serverTimestamp)(),
                date: dateStr,
                updatedAt: (0, firestore_1.serverTimestamp)(),
            };
            const docRef = await (0, firestore_1.addDoc)((0, firestore_1.collection)(firebase_1.db, 'orders'), orderData);
            // Return the created sale
            const newSale = {
                ...sale,
                id: docRef.id,
                createdAt: now.toISOString(),
                date: dateStr,
            };
            return newSale;
        }
        catch (error) {
            console.error('Error adding order to Firestore:', error);
            throw error;
        }
    },
    /**
     * Subscribe to real-time updates for orders
     */
    confirmRemainingCashReceived,
    subscribeToOrders(callback, period, startDate, endDate) {
        const ordersRef = (0, firestore_1.collection)(firebase_1.db, 'orders');
        // Get date range for filtering
        let filterStart = null;
        let filterEnd = null;
        if (period && period !== 'custom') {
            const range = getDateRangeForPeriod(period);
            filterStart = range.start;
            filterEnd = range.end;
        }
        else if (startDate && endDate) {
            filterStart = startDate;
            // We want to include the whole end day
            filterEnd = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate(), 23, 59, 59, 999);
        }
        // Subscribe to all orders and filter client-side
        let q = (0, firestore_1.query)(ordersRef, (0, firestore_1.orderBy)('createdAt', 'desc'));
        return (0, firestore_1.onSnapshot)(q, (snapshot) => {
            const sales = [];
            snapshot.forEach((doc) => {
                try {
                    const orderData = { id: doc.id, ...doc.data() };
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
                }
                catch (error) {
                    console.error(`Error converting order ${doc.id} to sale:`, error);
                }
            });
            callback(sales);
        }, (error) => {
            console.error('Error in orders subscription:', error);
            // Try with date field if createdAt fails
            try {
                q = (0, firestore_1.query)(ordersRef, (0, firestore_1.orderBy)('date', 'desc'));
                return (0, firestore_1.onSnapshot)(q, (snapshot) => {
                    const sales = [];
                    snapshot.forEach((doc) => {
                        try {
                            const orderData = { id: doc.id, ...doc.data() };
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
                        }
                        catch (error) {
                            console.error(`Error converting order ${doc.id} to sale:`, error);
                        }
                    });
                    callback(sales);
                }, (error) => {
                    console.error('Error in orders subscription (date fallback):', error);
                    callback([]);
                });
            }
            catch (fallbackError) {
                console.error('Both createdAt and date ordering failed:', fallbackError);
                callback([]);
            }
        });
    },
};
