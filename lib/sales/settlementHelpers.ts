import type { Sale, SaleItem } from './types';
import type { OrderSettlementProposal, OrderSettlementRecord, SettlementDirection } from './settlementTypes';

const EPS = 0.005;

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeSettlementDirection(
  previousOutstanding: number,
  proposedOutstanding: number
): SettlementDirection {
  const prev = roundMoney(previousOutstanding);
  const next = roundMoney(proposedOutstanding);
  if (next < prev - EPS) return 'decrease';
  if (next > prev + EPS) return 'increase';
  return 'unchanged';
}

export function isOrderFullyPaidForSettlement(sale: Sale): boolean {
  const outstanding = sale.outstandingTotal ?? 0;
  if (outstanding > EPS) return false;
  const paymentStatus = String(sale.orderPaymentStatus ?? sale.status ?? '').toLowerCase();
  return paymentStatus === 'paid' || sale.status === 'paid';
}

export function orderHasPendingRangeFinalPrice(sale: Sale): boolean {
  return sale.items.some((item) => item.needsFinalPrice);
}

export function orderRangeItemsNeedingFinalPrice(sale: Sale): SaleItem[] {
  return sale.items.filter((item) => item.needsFinalPrice);
}

export function hasPendingCustomerSettlement(sale: Sale): boolean {
  return sale.settlementProposal?.status === 'pending_customer';
}

export function hasAppliedSettlement(sale: Sale): boolean {
  return !!sale.settlement?.at;
}

export type SettlementButtonState = {
  disabled: boolean;
  disabledReason?: string;
};

/** Settlement button on the sales card — always shown; disabled only for hard blocks. */
export function getSettlementButtonState(sale: Sale): SettlementButtonState {
  if (isOrderFullyPaidForSettlement(sale)) {
    return {
      disabled: true,
    };
  }
  if (hasPendingCustomerSettlement(sale)) {
    return {
      disabled: true,
      disabledReason: 'بانتظار موافقة العميلة على المبلغ المقترح',
    };
  }
  return { disabled: false };
}

export function canConfirmRemainingCashForSale(sale: Sale): boolean {
  if (hasPendingCustomerSettlement(sale)) return false;
  if (orderHasPendingRangeFinalPrice(sale)) return false;
  const outstanding = sale.outstandingTotal ?? 0;
  if (outstanding <= EPS) return false;
  const cashStatus = String(sale.remainingCashConfirmationStatus ?? '').toLowerCase();
  if (cashStatus === 'received') return false;
  return true;
}

export function settlementDirectionLabelAr(direction: SettlementDirection): string {
  switch (direction) {
    case 'decrease':
      return 'نقصان عن المتبقي';
    case 'increase':
      return 'زيادة عن المتبقي';
    default:
      return 'بدون تغيير في المتبقي';
  }
}

export function parseSettlementReasonCodes(raw: Record<string, unknown>): string[] {
  if (Array.isArray(raw.reasonCodes)) {
    return raw.reasonCodes.map((c) => String(c).trim()).filter(Boolean);
  }
  const legacy = typeof raw.reasonCode === 'string' ? raw.reasonCode.trim() : '';
  return legacy ? [legacy] : [];
}

export function parseSettlementProposalFromFirestore(
  raw: unknown
): OrderSettlementProposal | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const proposedOutstanding = Number(o.proposedOutstanding);
  const previousOutstanding = Number(o.previousOutstanding);
  if (!Number.isFinite(proposedOutstanding) || !Number.isFinite(previousOutstanding)) {
    return null;
  }
  const direction = String(o.direction ?? '') as SettlementDirection;
  const status = String(o.status ?? '') as OrderSettlementProposal['status'];
  if (!status) return null;
  const proposedAt =
    typeof o.proposedAt === 'string'
      ? o.proposedAt
      : o.proposedAt && typeof (o.proposedAt as { toDate?: () => Date }).toDate === 'function'
        ? (o.proposedAt as { toDate: () => Date }).toDate().toISOString()
        : new Date().toISOString();
  const resolvedAtRaw = o.resolvedAt;
  const resolvedAt =
    typeof resolvedAtRaw === 'string'
      ? resolvedAtRaw
      : resolvedAtRaw &&
          typeof (resolvedAtRaw as { toDate?: () => Date }).toDate === 'function'
        ? (resolvedAtRaw as { toDate: () => Date }).toDate().toISOString()
        : null;
  return {
    proposedOutstanding,
    previousOutstanding,
    direction:
      direction === 'decrease' || direction === 'increase' || direction === 'unchanged'
        ? direction
        : computeSettlementDirection(previousOutstanding, proposedOutstanding),
    reason: typeof o.reason === 'string' ? o.reason : null,
    reasonCode: parseSettlementReasonCodes(o)[0] ?? null,
    reasonCodes: parseSettlementReasonCodes(o),
    reasonDetails: typeof o.reasonDetails === 'string' ? o.reasonDetails : null,
    status,
    proposedAt,
    proposedBy: typeof o.proposedBy === 'string' ? o.proposedBy : null,
    resolvedAt,
  };
}

export function parseSettlementRecordFromFirestore(raw: unknown): OrderSettlementRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const previousOutstanding = Number(o.previousOutstanding);
  const proposedOutstanding = Number(o.proposedOutstanding);
  if (!Number.isFinite(previousOutstanding) || !Number.isFinite(proposedOutstanding)) {
    return null;
  }
  const at =
    typeof o.at === 'string'
      ? o.at
      : o.at && typeof (o.at as { toDate?: () => Date }).toDate === 'function'
        ? (o.at as { toDate: () => Date }).toDate().toISOString()
        : null;
  if (!at) return null;
  const direction = String(o.direction ?? '') as SettlementDirection;
  return {
    at,
    by: typeof o.by === 'string' ? o.by : null,
    reason: typeof o.reason === 'string' ? o.reason : null,
    reasonCode: parseSettlementReasonCodes(o)[0] ?? null,
    reasonCodes: parseSettlementReasonCodes(o),
    reasonDetails: typeof o.reasonDetails === 'string' ? o.reasonDetails : null,
    previousOutstanding,
    proposedOutstanding,
    direction:
      direction === 'decrease' || direction === 'increase' || direction === 'unchanged'
        ? direction
        : computeSettlementDirection(previousOutstanding, proposedOutstanding),
  };
}
