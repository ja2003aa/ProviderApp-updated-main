export type SettlementDirection = 'decrease' | 'increase' | 'unchanged';

export type SettlementProposalStatus =
  | 'pending_customer'
  | 'applied'
  | 'rejected'
  | 'cancelled';

export type OrderSettlementProposal = {
  proposedOutstanding: number;
  previousOutstanding: number;
  direction: SettlementDirection;
  /** @deprecated Use reasonCodes + reasonDetails */
  reason?: string | null;
  /** @deprecated Prefer reasonCodes */
  reasonCode?: string | null;
  reasonCodes?: string[];
  reasonDetails?: string | null;
  status: SettlementProposalStatus;
  proposedAt: string;
  proposedBy: string | null;
  resolvedAt?: string | null;
};

export type OrderSettlementRecord = {
  at: string;
  by: string | null;
  /** @deprecated Use reasonCodes + reasonDetails */
  reason?: string | null;
  /** @deprecated Prefer reasonCodes */
  reasonCode?: string | null;
  reasonCodes?: string[];
  reasonDetails?: string | null;
  previousOutstanding: number;
  proposedOutstanding: number;
  direction: SettlementDirection;
};

export type OrderRangeFinalPriceInput = {
  lineId: string;
  bookingId?: string | null;
  finalPrice: number;
};

export type SubmitOrderSettlementInput = {
  proposedOutstanding: number;
  reasonCodes?: string[];
  /** @deprecated Prefer reasonCodes */
  reasonCode?: string | null;
  reasonDetails: string;
  /** @deprecated */
  reason?: string | null;
};
