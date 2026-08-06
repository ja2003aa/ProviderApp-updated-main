import type { OrderItemFinalPriceStatusValue } from "../constants/orderItemFinalPrice";
import type { OrderSettlementProposal, OrderSettlementRecord } from "./settlementTypes";

export type ID = string;

export type PaymentMethod = "cash" | "card" | "transfer" | "other";

export type SaleStatus = "paid" | "pending" | "refunded" | "no_show";

/** Each selected service is one line; never aggregate quantity on a line. */
export type OrderItemPricingType = "fixed" | "range";

/**
 * High-level rollup for the order document (details live on each SaleItem).
 * Monetary totals on the order remain rollups and may be provisional while any
 * range line is not `finalized`.
 */
export type OrderPriceRollupStatus =
  | "all_items_finalized"
  | "pending_final_prices"
  | "awaiting_admin"
  | "mixed";

export type SaleItem = {
  id: ID;
  type: "service" | "product";
  name: string;
  /** Billable unit amount (after stylist sync, this is the agreed price for the line). */
  unitPrice: number;
  discount?: number;
  /** Billable line total (qty 1 per row in normalized model). */
  total: number;
  pricingType: OrderItemPricingType;
  /** True when range-priced line still needs a proposed/final amount */
  needsFinalPrice: boolean;
  /**
   * Optional separate “locked” field; often `null` when the agreed amount already lives in `unitPrice`/`total`
   * (e.g. stylist `price_updated` sync). Use `unitPrice`/`total` for display and sums unless you rely on admin-finalize flows.
   */
  finalPrice: number | null;
  finalPriceStatus: OrderItemFinalPriceStatusValue;
  finalPriceUpdatedAt: string | null;
  finalPriceUpdatedBy: string | null;
  /** Links this line to a booking when syncing final price from calendar */
  bookingId?: string | null;
};

export type Sale = {
  id: ID;
  clientId?: string | null;
  clientName?: string | null;
  clientAvatarUrl?: string | null;
  clientAvatarColorIndex?: number | null;
  appointmentId?: string | null;
  bookingId?: string | null;
  items: SaleItem[];
  subtotal: number;
  extraFee?: number;
  discount?: number;
  tax?: number;
  total: number;
  outstandingTotal?: number;
  paidAmount?: number;
  paymentMethod: PaymentMethod;
  status: SaleStatus;
  notes?: string | null;
  employeeId?: string | null;
  employeeName?: string | null;
  createdAt: string;
  /** Service day (YYYY-MM-DD) — sales list, filters, and card header */
  date: string;
  /** Earliest appointment start time on `date` */
  time?: string | null;
  /** Aggregated from line-level `items[].finalPriceStatus` + `needsFinalPrice` */
  orderPriceRollupStatus?: OrderPriceRollupStatus;

  /** Firestore `orders` payment fields (preferred for display; mirror `total` / `paidAmount` / `outstandingTotal` when present) */
  orderPaymentStatus?: string | null;
  orderPaymentPlanType?: string | null;
  /** How the customer will pay any remaining balance (e.g. after deposit) */
  orderRemainingSettlementMethod?: string | null;
  /** Cash remaining flow — set when user chose cash for the remainder; `"received"` after stylist confirms */
  remainingCashConfirmationStatus?: string | null;

  /** Expected deposit from order doc (display / heuristics) */
  depositAmountRequired?: number | null;

  /** Last applied settlement (stylist closed the bill) */
  settlement?: OrderSettlementRecord | null;
  /** Increase pending customer approval */
  settlementProposal?: OrderSettlementProposal | null;

  /** True when the linked order/booking was cancelled — shown in sales log only, not calendar */
  isCancelledOrder?: boolean;
  /** e.g. ملغي (من العميلة) | ملغي (آليا) */
  cancelledOrderLabel?: string | null;
  orderStatus?: string | null;
  linkedBookingStatus?: string | null;
};

export type SalesPeriod = "today" | "thisWeek" | "thisMonth" | "custom";

export type SalesSummary = {
  totalSales: number;
  totalTransactions: number;
  averageTicket: number;
  byService: Record<string, { total: number; count: number }>;
  byEmployee: Record<string, { total: number; count: number }>;
};
