/**
 * Provider-side client for stylist subscription billing (phase 1 — dummy).
 * Amounts are always computed on the backend; never send a self-chosen price to charge.
 */

import { getFunctions, httpsCallable } from 'firebase/functions';

const billingFunctions = () => getFunctions(undefined, 'us-central1');

export type BillingMode = 'standard' | 'custom' | 'exempt';

export type SubscriptionStatus =
  | 'not_started'
  | 'active'
  | 'past_due'
  | 'grace_period'
  | 'suspended'
  | 'cancelled';

/** Lightweight summary mirrored on stylists/{id}.billing */
export type StylistBillingSummary = {
  status: SubscriptionStatus;
  planId: string | null;
  subscriptionId?: string | null;
  paymentMethodStatus?: 'not_added' | 'added' | 'failed' | string;
  defaultPaymentMethodId?: string | null;
  paidAt?: unknown;
  subscriptionStartsOn?: string;
  currentPeriodStartAt?: unknown;
  currentPeriodEndAt?: unknown;
  nextBillingAt?: unknown;
  gracePeriodEndsAt?: unknown;
  lastPaymentId?: string | null;
  billingMode?: BillingMode;
  autoRenew?: boolean;
  cancelAtPeriodEnd?: boolean;
  cancelledAt?: unknown;
  retryCount?: number;
};

export function readStylistBillingSummary(
  stylist: { billing?: Record<string, unknown> | null } | null | undefined
): StylistBillingSummary {
  const raw = stylist?.billing;
  if (!raw || typeof raw !== 'object') {
    return {
      status: 'not_started',
      planId: null,
      paymentMethodStatus: 'not_added',
      defaultPaymentMethodId: null,
      billingMode: 'standard',
      autoRenew: true,
      retryCount: 0,
    };
  }
  const status =
    typeof raw.status === 'string' && raw.status ? (raw.status as SubscriptionStatus) : 'not_started';
  return {
    status,
    planId: (raw.planId as string) || null,
    subscriptionId: (raw.subscriptionId as string) || null,
    paymentMethodStatus: (raw.paymentMethodStatus as string) || 'not_added',
    defaultPaymentMethodId: (raw.defaultPaymentMethodId as string) || null,
    paidAt: raw.paidAt ?? null,
    subscriptionStartsOn: (raw.subscriptionStartsOn as string) || 'go_live',
    currentPeriodStartAt: raw.currentPeriodStartAt ?? null,
    currentPeriodEndAt: raw.currentPeriodEndAt ?? null,
    nextBillingAt: raw.nextBillingAt ?? null,
    gracePeriodEndsAt: raw.gracePeriodEndsAt ?? null,
    lastPaymentId: (raw.lastPaymentId as string) || null,
    billingMode: (raw.billingMode as BillingMode) || 'standard',
    autoRenew: raw.autoRenew !== false,
    cancelAtPeriodEnd: raw.cancelAtPeriodEnd === true,
    cancelledAt: raw.cancelledAt ?? null,
    retryCount: Number(raw.retryCount || 0),
  };
}

export async function adminAssignStylistBillingPlan(input: {
  stylistId: string;
  planId?: string;
  billingMode?: BillingMode;
  customAmount?: number | null;
  exemptionReason?: string | null;
  exemptionEndsAt?: string | null;
  paymentMethodId?: string | null;
  autoRenew?: boolean;
}) {
  const fn = httpsCallable(billingFunctions(), 'adminAssignStylistBillingPlan');
  const res = await fn(input);
  return res.data;
}

export async function adminRunStylistBillingAction(input: {
  stylistId: string;
  action:
    | 'activate'
    | 'simulate_renewal_success'
    | 'simulate_renewal_failure'
    | 'enter_grace'
    | 'expire_grace'
    | 'suspend'
    | 'reactivate'
    | 'cancel';
  forceFail?: boolean;
  immediate?: boolean;
  reason?: string;
}) {
  const fn = httpsCallable(billingFunctions(), 'adminRunStylistBillingAction');
  const res = await fn(input);
  return res.data;
}

export async function adminAttachDummyBillingPaymentMethod(input: {
  stylistId: string;
  label?: string;
}) {
  const fn = httpsCallable(billingFunctions(), 'adminAttachDummyBillingPaymentMethod');
  const res = await fn(input);
  return res.data;
}

export async function getStylistBillingQuote(stylistId: string) {
  const fn = httpsCallable(billingFunctions(), 'getStylistBillingQuote');
  const res = await fn({ stylistId });
  return res.data;
}

export async function getStylistBillingSummaryRemote(stylistId: string) {
  const fn = httpsCallable(billingFunctions(), 'getStylistBillingSummary');
  const res = await fn({ stylistId });
  return res.data;
}
