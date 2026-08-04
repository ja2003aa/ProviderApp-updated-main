"use strict";
/**
 * Pure order↔booking price reconciliation (CommonJS for Cloud Functions).
 * Keep in sync with reconcileOrderFromBookings.ts
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildOrderRollupFields = exports.reconcileOrderItemsFromBookings = exports.rawOrderLineNetBillable = exports.resolveOrderLineIndexForBookingMeta = exports.collectBookingIdsForOrder = exports.resolveBookingLineFinalPrice = void 0;
const finalPriceStatus_1 = require("../constants/finalPriceStatus");
const orderItemFinalPrice_1 = require("../constants/orderItemFinalPrice");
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
    if (status === finalPriceStatus_1.FinalPriceStatus.PRICE_UPDATED ||
        status === finalPriceStatus_1.FinalPriceStatus.FINAL_PRICE_DONE_BY_ADMIN ||
        status === orderItemFinalPrice_1.OrderItemFinalPriceStatus.FINALIZED ||
        status === 'finalized') {
        return positiveNumber(booking.baseUnitPriceSnapshot);
    }
    return null;
}
exports.resolveBookingLineFinalPrice = resolveBookingLineFinalPrice;
function collectBookingIdsForOrder(orderData, extraBookingId) {
    const fromOrder = Array.isArray(orderData.bookingIds)
        ? orderData.bookingIds.map((x) => String(x).trim()).filter(Boolean)
        : [];
    const extra = extraBookingId?.trim();
    return [...new Set(extra ? [...fromOrder, extra] : fromOrder)];
}
exports.collectBookingIdsForOrder = collectBookingIdsForOrder;
function resolveOrderLineIndexForBookingMeta(items, bookingDocId, orderData) {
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
exports.resolveOrderLineIndexForBookingMeta = resolveOrderLineIndexForBookingMeta;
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
exports.rawOrderLineNetBillable = rawOrderLineNetBillable;
function reconcileOrderItemsFromBookings(items, orderData, bookingsById, opts) {
    const bookingIdsOnOrder = collectBookingIdsForOrder(orderData);
    const lineUpdatedAt = opts?.lineUpdatedAt ?? new Date();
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
exports.reconcileOrderItemsFromBookings = reconcileOrderItemsFromBookings;
function buildOrderRollupFields(items, orderData, options) {
    const paid = Number(orderData.amountPaidTotal ?? 0);
    const homeFee = Number(orderData.homeServiceFee ?? 0);
    const extras = Number(orderData.subtotalExtras ?? orderData.specExtraFeeTotal ?? 0);
    const platformFee = Number(orderData.platformFee ?? 0);
    const discount = Number(orderData.discountTotal ?? orderData.discount ?? 0);
    const tax = Number(orderData.taxTotal ?? orderData.tax ?? 0);
    const subtotalServices = items.reduce((sum, it) => sum + rawOrderLineNetBillable(it), 0);
    const grandTotal = Math.max(0, subtotalServices + homeFee + extras + platformFee + tax - discount);
    const amountOutstanding = Math.max(0, grandTotal - paid);
    const rollup = {
        items,
        subtotalServices,
        grandTotal,
        total: grandTotal,
        amountOutstanding,
        outstandingTotal: amountOutstanding,
        remainingAmountRequired: amountOutstanding,
        orderPriceRollupStatus: options?.orderPriceRollupStatus ?? 'all_items_finalized',
    };
    if (amountOutstanding > 0.005) {
        rollup.paymentStatus = paid > 0.005 ? 'partially_paid' : 'pending_payment';
        if (paid > 0.005) {
            rollup.orderStatus = 'partially_paid';
        }
    }
    else if (paid > 0.005 && grandTotal > 0.005) {
        rollup.paymentStatus = 'paid';
        rollup.orderStatus = 'paid';
    }
    const stylist = options?.assignedStylistUid?.trim();
    if (stylist) {
        rollup.stylistId = stylist;
    }
    return rollup;
}
exports.buildOrderRollupFields = buildOrderRollupFields;
