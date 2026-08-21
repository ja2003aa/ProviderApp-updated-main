"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveBookingLineFinalPrice = resolveBookingLineFinalPrice;
exports.collectBookingIdsForOrder = collectBookingIdsForOrder;
exports.reconcileOrderItemsFromBookings = reconcileOrderItemsFromBookings;
exports.buildOrderRollupFields = buildOrderRollupFields;
/**
 * Order↔booking reconciliation for Cloud Functions (keep aligned with lib/sales/reconcileOrderFromBookings.ts).
 */
const FINAL_PRICE_DONE = 'final_price_done_by_admin';
const PRICE_UPDATED = 'price_updated';
const FINALIZED = 'finalized';
function positiveNumber(value) {
    if (value == null || value === '')
        return null;
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : null;
}
function resolveBookingLineFinalPrice(booking) {
    const fromFinal = positiveNumber(booking.finalPrice);
    if (fromFinal != null)
        return fromFinal;
    const status = String(booking.finalPriceStatus ?? '').trim();
    if (status === PRICE_UPDATED ||
        status === FINAL_PRICE_DONE ||
        status === FINALIZED ||
        status === 'finalized') {
        return positiveNumber(booking.baseUnitPriceSnapshot);
    }
    return null;
}
function collectBookingIdsForOrder(orderData, extraBookingId) {
    const fromOrder = Array.isArray(orderData.bookingIds)
        ? orderData.bookingIds.map((x) => String(x).trim()).filter(Boolean)
        : [];
    const extra = extraBookingId?.trim();
    return [...new Set(extra ? [...fromOrder, extra] : fromOrder)];
}
function resolveOrderLineIndex(items, bookingDocId, orderData) {
    const bookingIdsOnOrder = collectBookingIdsForOrder(orderData);
    const b = String(bookingDocId).trim();
    if (!b || items.length === 0)
        return -1;
    const onLine = items.findIndex((it) => String(it.bookingId ?? '').trim() === b);
    if (onLine >= 0)
        return onLine;
    const pos = bookingIdsOnOrder.indexOf(b);
    if (pos >= 0 && pos < items.length)
        return pos;
    return items.length === 1 ? 0 : -1;
}
function rawOrderLineNetBillable(it) {
    const legacyQty = Math.max(1, Math.floor(Number(it.qty ?? it.quantity ?? 1)));
    const disc = Number(it.discount ?? 0);
    if (it.total != null && it.total !== '') {
        const t = Number(it.total);
        return Number.isFinite(t) ? Math.max(0, t) : 0;
    }
    const unit = Number(it.unitPrice ?? it.price ?? it.baseUnitPriceSnapshot ?? 0);
    const fromUnit = Math.max(0, unit * legacyQty - disc);
    if (fromUnit > 0)
        return fromUnit;
    const fp = it.finalPrice != null && it.finalPrice !== '' ? Number(it.finalPrice) : NaN;
    if (Number.isFinite(fp) && fp > 0)
        return Math.max(0, fp * legacyQty - disc);
    return 0;
}
function reconcileOrderItemsFromBookings(items, orderData, bookingsById) {
    const bookingIdsOnOrder = collectBookingIdsForOrder(orderData);
    const lineUpdatedAt = new Date();
    let next = items.map((it) => ({ ...it }));
    if (bookingIdsOnOrder.length > 0 && bookingIdsOnOrder.length === next.length) {
        next = next.map((line, i) => ({
            ...line,
            bookingId: bookingIdsOnOrder[i] || line.bookingId,
        }));
    }
    const idsToApply = bookingIdsOnOrder.length > 0 ? bookingIdsOnOrder : [...bookingsById.keys()];
    for (const bId of idsToApply) {
        const booking = bookingsById.get(bId);
        if (!booking)
            continue;
        const amount = resolveBookingLineFinalPrice(booking);
        if (amount == null)
            continue;
        const lineIdx = resolveOrderLineIndex(next, bId, orderData);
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
        line.finalPriceStatus = FINALIZED;
        line.finalPriceUpdatedAt = lineUpdatedAt;
        line.finalPriceUpdatedBy = booking.finalPriceUpdatedBy ?? null;
        line.priceDisplaySnapshot = String(amount);
        delete line.awaitingAdminDecision;
        delete line.qty;
        delete line.quantity;
        next[lineIdx] = line;
    }
    return next;
}
function buildOrderRollupFields(items, orderData) {
    const paid = Number(orderData.amountPaidTotal ?? 0);
    const homeFee = Number(orderData.homeServiceFee ?? 0);
    const extras = Number(orderData.subtotalExtras ?? orderData.specExtraFeeTotal ?? 0);
    const platformFee = Number(orderData.platformFee ?? 0);
    const discount = Number(orderData.discountTotal ?? orderData.discount ?? 0);
    const tax = Number(orderData.taxTotal ?? orderData.tax ?? 0);
    const subtotalServices = items.reduce((sum, it) => sum + rawOrderLineNetBillable(it), 0);
    const grandTotal = Math.max(0, subtotalServices + homeFee + extras + platformFee + tax - discount);
    const outstanding = Math.max(0, Math.round((grandTotal - paid) * 100) / 100);
    let paymentStatus = 'pending_payment';
    let orderStatus = 'pending_payment';
    if (outstanding > 0.005) {
        paymentStatus = paid > 0.005 ? 'partially_paid' : 'pending_payment';
        orderStatus = paid > 0.005 ? 'partially_paid' : 'pending_payment';
    }
    else if (paid > 0.005 && grandTotal > 0.005) {
        paymentStatus = 'paid';
        orderStatus = 'paid';
    }
    return {
        items,
        subtotalServices,
        grandTotal,
        total: grandTotal,
        amountOutstanding: outstanding,
        outstandingTotal: outstanding,
        remainingAmountRequired: outstanding,
        orderPriceRollupStatus: 'all_items_finalized',
        paymentStatus,
        orderStatus,
    };
}
//# sourceMappingURL=orderReconcileLogic.js.map