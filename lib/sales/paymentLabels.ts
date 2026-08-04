/** User-facing label for off-app / in-person payment (Firestore may still use `cash`). */
export const OFF_APP_PAYMENT_LABEL_AR = 'دفع خارج التطبيق';

/** How the customer pays any remaining balance after deposit — not "تسوية" */
export function remainingPaymentMethodLabelAr(raw: string | null | undefined): string {
  if (raw == null || raw === '') return '—';
  const s = raw.toLowerCase();
  if (s === 'cash') return OFF_APP_PAYMENT_LABEL_AR;
  if (s === 'card') return 'بطاقة';
  if (s === 'transfer') return 'تحويل';
  return raw;
}

/** @deprecated Use remainingPaymentMethodLabelAr — kept for imports */
export const settlementMethodLabelAr = remainingPaymentMethodLabelAr;

export function paymentMethodLabelAr(method: string): string {
  switch (method.toLowerCase()) {
    case 'cash':
      return OFF_APP_PAYMENT_LABEL_AR;
    case 'card':
      return 'بطاقة';
    case 'transfer':
      return 'تحويل';
    case 'apple_pay':
      return 'Apple Pay';
    default:
      return 'أخرى';
  }
}

export function ledgerPaymentTypeLabelAr(type: string): string {
  const t = type.toLowerCase();
  if (t === 'deposit') return 'عربون (دفع إلكتروني)';
  if (t === 'remaining_cash') return `المتبقي — ${OFF_APP_PAYMENT_LABEL_AR}`;
  if (t === 'payment') return 'دفعة';
  if (t === 'grand_total_updated') return 'تحديث إجمالي الطلب';
  if (t === 'artist_settlement') return 'تسوية المبلغ (أرتست)';
  if (t === 'settlement_proposal') return 'طلب تعديل مبلغ — بانتظار العميلة';
  return `سجل (${type})`;
}

export function ledgerGatewayLabelAr(
  gateway: string | null | undefined,
  method?: string | null
): string {
  if (method) {
    const m = method.toLowerCase();
    if (m === 'apple_pay') return 'Apple Pay';
    if (m === 'mada') return 'مدى';
  }
  if (gateway == null || gateway === '') return '';
  const g = gateway.toLowerCase();
  if (g === 'moyasar') return 'مويسر';
  if (g === 'tap') return 'Tap';
  if (g === 'cash') return OFF_APP_PAYMENT_LABEL_AR;
  return gateway;
}

export function ledgerStatusLabelAr(status: string | null | undefined): string {
  const s = String(status ?? '').toLowerCase();
  if (s === 'succeeded' || s === 'paid' || s === 'captured') return 'تم الدفع';
  if (s === 'recorded' || s === 'applied') return 'مسجّل';
  if (s === 'pending_customer') return 'بانتظار العميلة';
  return status ?? '—';
}
