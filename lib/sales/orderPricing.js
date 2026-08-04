"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.computeOrderPriceRollupStatus = computeOrderPriceRollupStatus;
exports.completeSaleItemsForOrderWrite = completeSaleItemsForOrderWrite;
const orderItemFinalPrice_1 = require("../constants/orderItemFinalPrice");
/**
 * Aggregated order-level pricing state from per-line `SaleItem` fields only.
 */
function computeOrderPriceRollupStatus(items) {
    if (items.length === 0)
        return 'all_items_finalized';
    if (items.some((i) => i.needsFinalPrice))
        return 'pending_final_prices';
    /** Line still needs platform/salon admin action on the order (excludes pure `finalized` / `not_needed`). */
    const needsAdminAttention = items.some((i) => i.finalPriceStatus === orderItemFinalPrice_1.OrderItemFinalPriceStatus.AWAITING_ADMIN_DECISION ||
        i.finalPriceStatus === orderItemFinalPrice_1.OrderItemFinalPriceStatus.PRICE_UPDATED);
    const hasFinalized = items.some((i) => i.finalPriceStatus === orderItemFinalPrice_1.OrderItemFinalPriceStatus.FINALIZED);
    const hasNotNeeded = items.some((i) => i.finalPriceStatus === orderItemFinalPrice_1.OrderItemFinalPriceStatus.NOT_NEEDED);
    if (needsAdminAttention && (hasFinalized || hasNotNeeded))
        return 'mixed';
    if (needsAdminAttention)
        return 'awaiting_admin';
    const uniq = new Set(items.map((i) => i.finalPriceStatus));
    if (uniq.size > 1)
        return 'mixed';
    return 'all_items_finalized';
}
/**
 * Ensures every `SaleItem` has explicit final-pricing fields before persisting to Firestore.
 * Call this from any code path that writes `orders` (Provider `addSale`, tests, or copied logic).
 */
function completeSaleItemsForOrderWrite(items) {
    return items.map(completeOneSaleItemForWrite);
}
function completeOneSaleItemForWrite(item) {
    const pricingType = item.pricingType;
    const finalPrice = item.finalPrice ?? null;
    const finalPriceUpdatedAt = item.finalPriceUpdatedAt ?? null;
    const finalPriceUpdatedBy = item.finalPriceUpdatedBy ?? null;
    if (pricingType === 'fixed') {
        return {
            ...item,
            needsFinalPrice: false,
            finalPrice,
            finalPriceStatus: item.finalPriceStatus ?? orderItemFinalPrice_1.OrderItemFinalPriceStatus.NOT_NEEDED,
            finalPriceUpdatedAt,
            finalPriceUpdatedBy,
        };
    }
    let needsFinalPrice = item.needsFinalPrice;
    let finalPriceStatus = item.finalPriceStatus ?? orderItemFinalPrice_1.OrderItemFinalPriceStatus.NOT_NEEDED;
    if (finalPriceStatus === orderItemFinalPrice_1.OrderItemFinalPriceStatus.AWAITING_ADMIN_DECISION ||
        finalPriceStatus === orderItemFinalPrice_1.OrderItemFinalPriceStatus.PRICE_UPDATED ||
        finalPriceStatus === orderItemFinalPrice_1.OrderItemFinalPriceStatus.FINALIZED) {
        needsFinalPrice = false;
    }
    else if (needsFinalPrice === undefined) {
        needsFinalPrice = true;
    }
    return {
        ...item,
        needsFinalPrice: !!needsFinalPrice,
        finalPrice,
        finalPriceStatus,
        finalPriceUpdatedAt,
        finalPriceUpdatedBy,
    };
}
