"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrderItemFinalPriceStatus = void 0;
/**
 * Per–order-line final pricing (stored on each `orders.items[]` entry only).
 * Order root must not duplicate these decisions—only `orderPriceRollupStatus` summarizes.
 */
exports.OrderItemFinalPriceStatus = {
    /** Fixed-price lines or range lines with no admin workflow yet */
    NOT_NEEDED: 'not_needed',
    /** Stylist set proposed amount; admin must confirm (legacy / non-booking flows) */
    AWAITING_ADMIN_DECISION: 'awaiting_admin_decision',
    /**
     * Stylist entered final price for this line (same meaning as booking `price_updated` /
     * `FinalPriceStatus.PRICE_UPDATED`). Order may still need admin/billing confirmation separately.
     */
    PRICE_UPDATED: 'price_updated',
    /** Admin locked the line amount */
    FINALIZED: 'finalized',
};
