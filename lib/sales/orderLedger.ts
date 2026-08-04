import {
  collection,
  doc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import { roundMoney } from './settlementHelpers';

/** Ledger event types in `orderPayments` — not all are monetary charges */
export type OrderLedgerEventType =
  | 'deposit'
  | 'remaining_cash'
  | 'payment'
  | 'grand_total_updated'
  | 'artist_settlement'
  | 'settlement_proposal';

export type OrderLedgerEventInput = {
  orderId: string;
  type: OrderLedgerEventType;
  amount?: number;
  currency?: string;
  gateway?: string | null;
  method?: string | null;
  status?: string;
  note?: string | null;
  previousGrandTotal?: number;
  newGrandTotal?: number;
  previousOutstanding?: number;
  newOutstanding?: number;
  reasonDetails?: string | null;
  userId?: string | null;
  stylistId?: string | null;
  providerId?: string | null;
};

export type OrderLedgerTimelineEntry = {
  id: string;
  orderId: string;
  type: OrderLedgerEventType;
  amount: number;
  gateway?: string | null;
  method?: string | null;
  status?: string | null;
  currency?: string | null;
  note?: string | null;
  previousGrandTotal?: number | null;
  newGrandTotal?: number | null;
  previousOutstanding?: number | null;
  newOutstanding?: number | null;
  reasonDetails?: string | null;
  atMs: number;
  isMonetaryCharge: boolean;
};

const EPS = 0.005;

export function inferOrderPaymentType(raw: Record<string, unknown>): OrderLedgerEventType {
  const explicit = String(raw.type ?? '').trim().toLowerCase();
  if (explicit === 'deposit') return 'deposit';
  if (explicit === 'remaining_cash') return 'remaining_cash';
  if (explicit === 'grand_total_updated') return 'grand_total_updated';
  if (explicit === 'artist_settlement') return 'artist_settlement';
  if (explicit === 'settlement_proposal') return 'settlement_proposal';

  const gateway = String(raw.gateway ?? '').toLowerCase();
  const method = String(raw.method ?? raw.paymentMethod ?? '').toLowerCase();
  const tap = raw.tapChargeId != null || gateway === 'tap';
  const captured =
    String(raw.status ?? raw.tapStatus ?? '').toLowerCase() === 'captured' ||
    String(raw.status ?? '').toLowerCase() === 'succeeded';

  if (tap && captured) return 'deposit';
  if (method === 'cash' || gateway === 'cash') return 'remaining_cash';
  return 'payment';
}

export function ledgerEventIsMonetaryCharge(type: OrderLedgerEventType): boolean {
  return type === 'deposit' || type === 'remaining_cash' || type === 'payment';
}

export function mapFirestoreDocToLedgerEntry(
  id: string,
  raw: Record<string, unknown>
): OrderLedgerTimelineEntry {
  const type = inferOrderPaymentType(raw);
  const atMs = timestampToMs(raw.paidAt ?? raw.capturedAt ?? raw.createdAt);
  return {
    id,
    orderId: String(raw.orderId ?? ''),
    type,
    amount: Number(raw.amount ?? 0),
    gateway: raw.gateway != null ? String(raw.gateway) : null,
    method:
      raw.method != null
        ? String(raw.method)
        : raw.paymentMethod != null
          ? String(raw.paymentMethod)
          : null,
    status:
      raw.status != null
        ? String(raw.status)
        : raw.tapStatus != null
          ? String(raw.tapStatus)
          : null,
    currency: raw.currency != null ? String(raw.currency) : 'SAR',
    note:
      raw.note != null
        ? String(raw.note)
        : raw.gatewayMessage != null
          ? String(raw.gatewayMessage)
          : null,
    previousGrandTotal: numOrNull(raw.previousGrandTotal),
    newGrandTotal: numOrNull(raw.newGrandTotal),
    previousOutstanding: numOrNull(raw.previousOutstanding),
    newOutstanding: numOrNull(raw.newOutstanding),
    reasonDetails: raw.reasonDetails != null ? String(raw.reasonDetails) : null,
    atMs,
    isMonetaryCharge: ledgerEventIsMonetaryCharge(type),
  };
}

function numOrNull(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function timestampToMs(v: unknown): number {
  if (v && typeof v === 'object' && 'seconds' in (v as object)) {
    return Number((v as { seconds: number }).seconds) * 1000;
  }
  if (v instanceof Date) return v.getTime();
  if (typeof v === 'string') return new Date(v).getTime() || 0;
  return 0;
}

export function buildOrderLedgerTimeline(
  entries: OrderLedgerTimelineEntry[]
): OrderLedgerTimelineEntry[] {
  return [...entries].sort((a, b) => a.atMs - b.atMs);
}

type BatchLike = {
  set: (ref: ReturnType<typeof doc>, data: Record<string, unknown>) => void;
};

type TransactionLike = {
  set: (ref: ReturnType<typeof doc>, data: Record<string, unknown>) => void;
};

function ledgerPayload(input: OrderLedgerEventInput): Record<string, unknown> {
  const ts = serverTimestamp();
  return {
    orderId: input.orderId,
    type: input.type,
    amount: roundMoney(input.amount ?? 0),
    currency: input.currency ?? 'SAR',
    gateway: input.gateway ?? null,
    method: input.method ?? null,
    status: input.status ?? 'recorded',
    note: input.note ?? null,
    previousGrandTotal: input.previousGrandTotal ?? null,
    newGrandTotal: input.newGrandTotal ?? null,
    previousOutstanding: input.previousOutstanding ?? null,
    newOutstanding: input.newOutstanding ?? null,
    reasonDetails: input.reasonDetails ?? null,
    userId: input.userId ?? null,
    stylistId: input.stylistId ?? null,
    providerId: input.providerId ?? null,
    paidAt: ts,
    createdAt: ts,
    updatedAt: ts,
  };
}

export function appendOrderLedgerEventToBatch(
  batch: BatchLike,
  input: OrderLedgerEventInput
): string {
  const ref = doc(collection(db, 'orderPayments'));
  batch.set(ref, ledgerPayload(input));
  return ref.id;
}

export function appendOrderLedgerEventToTransaction(
  tx: TransactionLike,
  input: OrderLedgerEventInput
): string {
  const ref = doc(collection(db, 'orderPayments'));
  tx.set(ref, ledgerPayload(input));
  return ref.id;
}

export async function appendOrderLedgerEvent(input: OrderLedgerEventInput): Promise<string> {
  const batch = writeBatch(db);
  const id = appendOrderLedgerEventToBatch(batch, input);
  await batch.commit();
  return id;
}

export function shouldLogGrandTotalChange(
  previousGrandTotal: number,
  newGrandTotal: number,
  previousOutstanding: number,
  newOutstanding: number
): boolean {
  return (
    Math.abs(previousGrandTotal - newGrandTotal) > EPS ||
    Math.abs(previousOutstanding - newOutstanding) > EPS
  );
}

export function grandTotalChangeNoteAr(
  previousGrandTotal: number,
  newGrandTotal: number,
  previousOutstanding: number,
  newOutstanding: number
): string {
  const parts: string[] = [];
  if (Math.abs(previousGrandTotal - newGrandTotal) > EPS) {
    parts.push(`الإجمالي: ${previousGrandTotal} ← ${newGrandTotal} ر.س`);
  }
  if (Math.abs(previousOutstanding - newOutstanding) > EPS) {
    parts.push(`المتبقي: ${previousOutstanding} ← ${newOutstanding} ر.س`);
  }
  return parts.join(' · ');
}
