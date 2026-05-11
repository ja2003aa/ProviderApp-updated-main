/**
 * Canonical final-price workflow strings for bookings + orders.
 * Use these everywhere (provider app, admin, Cloud Functions) to avoid drift.
 */
export const FinalPriceStatus = {
  AWAITING_ADMIN_DECISION: 'awaiting_admin_decision',
  /** Stylist entered final price for a range-priced service */
  PRICE_UPDATED: 'price_updated',
  /** Admin approved / set final amount */
  FINAL_PRICE_DONE_BY_ADMIN: 'final_price_done_by_admin',
} as const;

export type FinalPriceStatusValue =
  (typeof FinalPriceStatus)[keyof typeof FinalPriceStatus];
