"use strict";
/**
 * Resolve billable amount for a visit from booking + optional linked order.
 * User-app bookings do not store `baseTotal`; money lives on `baseUnitPriceSnapshot`,
 * `finalPrice`, and `orders/{id}.items[]`.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.rawOrderLineNetBillable = rawOrderLineNetBillable;
exports.resolveBookingVisitAmount = resolveBookingVisitAmount;
function positiveNumber(value) {
    if (value == null || value === "")
        return null;
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : null;
}
function bookingExtrasTotal(booking) {
    return (positiveNumber(booking.specsExtraFeeTotal) ??
        positiveNumber(booking.specExtraFeeTotal) ??
        0);
}
/** Aligns with `rawOrderLineNetBillable` in lib/sales/firebase.ts */
function rawOrderLineNetBillable(it) {
    const row = it;
    const legacyQty = Math.max(1, Math.floor(Number(row.qty ?? row.quantity ?? 1)));
    const disc = Number(row.discount ?? 0);
    if (row.total != null && row.total !== "") {
        const t = Number(row.total);
        return Number.isFinite(t) ? Math.max(0, t) : 0;
    }
    const unit = Number(row.unitPrice ?? row.price ?? row.baseUnitPriceSnapshot ?? 0);
    const fromUnit = Math.max(0, unit * legacyQty - disc);
    if (fromUnit > 0)
        return fromUnit;
    const fp = row.finalPrice != null && row.finalPrice !== "" ? Number(row.finalPrice) : NaN;
    if (Number.isFinite(fp) && fp > 0) {
        return Math.max(0, fp * legacyQty - disc);
    }
    return 0;
}
function resolveOrderLineIndex(items, bookingDocId, orderData) {
    const b = String(bookingDocId).trim();
    if (!b || items.length === 0)
        return -1;
    const onLine = items.findIndex((it) => String(it.bookingId ?? "").trim() === b);
    if (onLine >= 0)
        return onLine;
    const bookingIdsOnOrder = Array.isArray(orderData.bookingIds)
        ? orderData.bookingIds.map((x) => String(x).trim())
        : [];
    if (bookingIdsOnOrder.includes(b)) {
        const pos = bookingIdsOnOrder.indexOf(b);
        if (pos >= 0 && pos < items.length)
            return pos;
    }
    if (items.length === 1)
        return 0;
    return -1;
}
function resolveBookingVisitAmount(booking, order, bookingDocId) {
    const fromFinal = positiveNumber(booking.finalPrice);
    if (fromFinal != null)
        return fromFinal;
    const extras = bookingExtrasTotal(booking);
    const baseUnit = positiveNumber(booking.baseUnitPriceSnapshot);
    if (baseUnit != null)
        return baseUnit + extras;
    const legacyTotal = positiveNumber(booking.baseTotal);
    if (legacyTotal != null)
        return legacyTotal;
    const legacyBase = positiveNumber(booking.basePrice);
    if (legacyBase != null)
        return legacyBase + extras;
    if (order && bookingDocId) {
        const items = Array.isArray(order.items)
            ? order.items
            : [];
        const idx = resolveOrderLineIndex(items, bookingDocId, order);
        if (idx >= 0) {
            const lineAmt = rawOrderLineNetBillable(items[idx]);
            if (lineAmt > 0)
                return lineAmt;
        }
        if (items.length === 1) {
            const lineAmt = rawOrderLineNetBillable(items[0]);
            if (lineAmt > 0)
                return lineAmt;
        }
        const grand = positiveNumber(order.grandTotal) ?? positiveNumber(order.total);
        if (grand != null && items.length <= 1)
            return grand;
    }
    return null;
}
