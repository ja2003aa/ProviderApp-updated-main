/**
 * Canonical order payment amount resolution.
 * Keeps grandTotal / paid / outstanding consistent when Firestore fields disagree.
 */

const EPS = 0.005;

export type OrderPaymentAmountFields = {
  grandTotal?: number | null;
  total?: number | null;
  amountPaidTotal?: number | null;
  amountOutstanding?: number | null;
  outstandingTotal?: number | null;
  remainingAmountRequired?: number | null;
  paymentStatus?: string | null;
  orderStatus?: string | null;
  paymentPlanType?: string | null;
  depositAmountRequired?: number | null;
  remainingSettlementMethod?: string | null;
  remainingCashConfirmationStatus?: string | null;
};

export type ResolvedOrderPaymentAmounts = {
  grandTotal: number;
  paidAmount: number;
  outstanding: number;
  paymentStatus: string;
  /** True when stored Firestore fields disagreed and math was used */
  fieldsWereInconsistent: boolean;
};

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function positiveOrNull(value: unknown): number | null {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/**
 * All payment-amount fields that must stay in sync on every order write.
 */
export function buildSyncedPaymentAmountFields(
  grandTotal: number,
  paidAmount: number
): {
  amountOutstanding: number;
  outstandingTotal: number;
  remainingAmountRequired: number;
  paymentStatus: string;
  orderStatus: string;
} {
  const gt = roundMoney(Math.max(0, grandTotal));
  const paid = roundMoney(Math.max(0, paidAmount));
  const outstanding = roundMoney(Math.max(0, gt - paid));

  let paymentStatus: string;
  let orderStatus: string;
  if (outstanding > EPS) {
    paymentStatus = paid > EPS ? 'partially_paid' : 'pending_payment';
    orderStatus = paid > EPS ? 'partially_paid' : 'pending_payment';
  } else if (paid > EPS && gt > EPS) {
    paymentStatus = 'paid';
    orderStatus = 'paid';
  } else {
    paymentStatus = 'pending_payment';
    orderStatus = 'pending_payment';
  }

  return {
    amountOutstanding: outstanding,
    outstandingTotal: outstanding,
    remainingAmountRequired: outstanding,
    paymentStatus,
    orderStatus,
  };
}

/**
 * Resolve display + business logic amounts from an order document.
 * Prefers `grandTotal - amountPaidTotal` when stored outstanding fields conflict.
 */
export function resolveOrderPaymentAmounts(
  order: OrderPaymentAmountFields,
  options?: { grandTotal?: number }
): ResolvedOrderPaymentAmounts {
  const grandTotal = roundMoney(
    Math.max(0, options?.grandTotal ?? Number(order.grandTotal ?? order.total ?? 0))
  );

  const paidFromField = positiveOrNull(order.amountPaidTotal);

  const storedOutstandingCandidates = [
    positiveOrNull(order.amountOutstanding),
    positiveOrNull(order.outstandingTotal),
    positiveOrNull(order.remainingAmountRequired),
  ].filter((v): v is number => v != null);

  const computedFromPaid =
    paidFromField != null ? roundMoney(Math.max(0, grandTotal - paidFromField)) : null;

  let fieldsWereInconsistent = false;
  let outstanding: number;

  if (computedFromPaid != null) {
    outstanding = computedFromPaid;
    const storedDistinct = [
      ...new Set(storedOutstandingCandidates.map((c) => roundMoney(c))),
    ];
    if (
      storedDistinct.length > 1 ||
      (storedDistinct.length === 1 && Math.abs(storedDistinct[0]! - computedFromPaid) > EPS)
    ) {
      fieldsWereInconsistent = true;
    }
    if (storedDistinct.length === 0 && computedFromPaid > EPS) {
      // paid known, no outstanding fields — ok
    }
  } else if (storedOutstandingCandidates.length > 0) {
    const distinct = [...new Set(storedOutstandingCandidates.map((c) => roundMoney(c)))];
    if (distinct.length > 1) {
      fieldsWereInconsistent = true;
      outstanding = roundMoney(Math.max(0, grandTotal - (paidFromField ?? 0)));
    } else {
      outstanding = distinct[0]!;
    }
  } else if (
    order.paymentPlanType === 'deposit_then_remaining' &&
    positiveOrNull(order.depositAmountRequired) != null &&
    (order.paymentStatus?.toLowerCase() === 'partially_paid' ||
      order.orderStatus === 'pending_payment')
  ) {
    const dep = positiveOrNull(order.depositAmountRequired)!;
    outstanding = roundMoney(Math.max(0, grandTotal - dep));
  } else {
    const legacyPaid =
      order.paymentStatus?.toLowerCase() === 'paid' ||
      order.orderStatus?.toLowerCase() === 'paid';
    outstanding = legacyPaid ? 0 : grandTotal;
  }

  let paidAmount =
    paidFromField ?? roundMoney(Math.max(0, grandTotal - outstanding));

  // Deposit + remainder: never treat as fully settled while grandTotal > paid
  if (
    order.paymentPlanType === 'deposit_then_remaining' &&
    paidFromField != null &&
    paidFromField < grandTotal - EPS &&
    outstanding < EPS
  ) {
    fieldsWereInconsistent = true;
    outstanding = roundMoney(Math.max(0, grandTotal - paidFromField));
    paidAmount = paidFromField;
  }

  // Cash remainder chosen but not confirmed — keep outstanding visible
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
    cashNotConfirmed &&
    paidFromField != null &&
    paidFromField < grandTotal - EPS &&
    outstanding < EPS
  ) {
    fieldsWereInconsistent = true;
    outstanding = roundMoney(Math.max(0, grandTotal - paidFromField));
    paidAmount = paidFromField;
  }

  const synced = buildSyncedPaymentAmountFields(grandTotal, paidAmount);
  let paymentStatus = synced.paymentStatus;
  if (
    order.paymentStatus?.toLowerCase() === 'partially_paid' &&
    outstanding > EPS
  ) {
    paymentStatus = 'partially_paid';
  }

  return {
    grandTotal,
    paidAmount: roundMoney(paidAmount),
    outstanding: roundMoney(outstanding),
    paymentStatus,
    fieldsWereInconsistent,
  };
}

/** Patch object for Firestore — always writes all mirrored outstanding fields together */
export function paymentAmountPatchFromTotals(
  grandTotal: number,
  paidAmount: number
): ReturnType<typeof buildSyncedPaymentAmountFields> & {
  grandTotal: number;
  total: number;
  amountPaidTotal: number;
} {
  const gt = roundMoney(grandTotal);
  const paid = roundMoney(paidAmount);
  return {
    grandTotal: gt,
    total: gt,
    amountPaidTotal: paid,
    ...buildSyncedPaymentAmountFields(gt, paid),
  };
}
