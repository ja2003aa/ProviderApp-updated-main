import type { ProviderProfile } from './types';
import { normalizeArabicDigits } from '../arabicDigits';

export type PaymentType = 'prepayment' | 'deposit' | 'payLater';
export type DepositMode = 'percent' | 'fixed_order' | 'per_service';

export type PaymentFormState = {
  paymentType: PaymentType;
  depositMode: DepositMode;
  depositPercent: string;
  depositFixedAmount: string;
  depositPerServiceAmount: string;
  savedDepositPercent: string;
  savedDepositMode: DepositMode;
  savedDepositFixedAmount: string;
  savedDepositPerServiceAmount: string;
};

export function hydratePaymentFormFromProfile(data: ProviderProfile): PaymentFormState {
  const depositValue = data.depositPercent?.toString() || '';
  const fixedStr = data.depositFixedAmount != null ? String(data.depositFixedAmount) : '';
  const perStr = data.depositPerServiceAmount != null ? String(data.depositPerServiceAmount) : '';

  let depositMode: DepositMode = 'percent';
  if (data.depositMode === 'fixed_order' || (data.depositFixedAmount != null && data.depositFixedAmount > 0)) {
    depositMode = 'fixed_order';
  } else if (data.depositMode === 'per_service' || (data.depositPerServiceAmount != null && data.depositPerServiceAmount > 0)) {
    depositMode = 'per_service';
  } else if (data.depositMode === 'percent' || (data.depositPercent != null && data.depositPercent > 0)) {
    depositMode = 'percent';
  }

  let paymentType: PaymentType = 'payLater';
  if (data.prepaymentOnly === true) {
    paymentType = 'prepayment';
  } else if (
    (data.depositPercent != null && data.depositPercent > 0) ||
    (data.depositFixedAmount != null && data.depositFixedAmount > 0) ||
    (data.depositPerServiceAmount != null && data.depositPerServiceAmount > 0)
  ) {
    paymentType = 'deposit';
  }

  return {
    paymentType,
    depositMode,
    depositPercent: depositValue,
    depositFixedAmount: fixedStr,
    depositPerServiceAmount: perStr,
    savedDepositPercent: depositValue,
    savedDepositMode: depositMode,
    savedDepositFixedAmount: fixedStr,
    savedDepositPerServiceAmount: perStr,
  };
}

export function validatePaymentForm(state: PaymentFormState): string | null {
  if (state.paymentType !== 'deposit') return null;

  const norm = normalizeArabicDigits;
  if (state.depositMode === 'percent') {
    const p = parseFloat(norm(state.depositPercent));
    if (!state.depositPercent.trim() || isNaN(p) || p <= 0 || p > 100) {
      return 'أدخلي نسبة عربون صحيحة بين 1 و 100';
    }
  } else if (state.depositMode === 'fixed_order') {
    const v = parseFloat(norm(state.depositFixedAmount));
    if (!state.depositFixedAmount.trim() || isNaN(v) || v <= 0) {
      return 'أدخلي مبلغ عربون أكبر من صفر للطلب كاملاً';
    }
  } else {
    const v = parseFloat(norm(state.depositPerServiceAmount));
    if (!state.depositPerServiceAmount.trim() || isNaN(v) || v <= 0) {
      return 'أدخلي مبلغ عربون أكبر من صفر لكل خدمة';
    }
  }
  return null;
}

export function buildPaymentProfileUpdates(state: PaymentFormState): Partial<ProviderProfile> {
  const norm = normalizeArabicDigits;
  const base: Partial<ProviderProfile> = {
    prepaymentOnly: state.paymentType === 'prepayment',
  };

  if (state.paymentType !== 'deposit') {
    return {
      ...base,
      depositMode: null,
      depositPercent: null,
      depositFixedAmount: null,
      depositPerServiceAmount: null,
    };
  }

  if (state.depositMode === 'percent') {
    const parsed = state.depositPercent.trim() ? parseFloat(norm(state.depositPercent)) : NaN;
    return {
      ...base,
      depositMode: 'percent',
      depositPercent: !isNaN(parsed) ? Math.max(0, Math.min(100, parsed)) : null,
      depositFixedAmount: null,
      depositPerServiceAmount: null,
    };
  }

  if (state.depositMode === 'fixed_order') {
    const parsed = state.depositFixedAmount.trim() ? parseFloat(norm(state.depositFixedAmount)) : NaN;
    return {
      ...base,
      depositMode: 'fixed_order',
      depositPercent: null,
      depositFixedAmount: !isNaN(parsed) && parsed > 0 ? parsed : null,
      depositPerServiceAmount: null,
    };
  }

  const parsed = state.depositPerServiceAmount.trim()
    ? parseFloat(norm(state.depositPerServiceAmount))
    : NaN;
  return {
    ...base,
    depositMode: 'per_service',
    depositPercent: null,
    depositFixedAmount: null,
    depositPerServiceAmount: !isNaN(parsed) && parsed > 0 ? parsed : null,
  };
}
