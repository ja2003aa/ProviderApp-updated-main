export type SettlementReasonCode =
  | 'added_service'
  | 'cancelled_service'
  | 'client_count_change'
  | 'delivery_fee_increase'
  | 'delivery_fee_cancel'
  | 'discount';

export type SettlementReasonOption = {
  code: SettlementReasonCode;
  label: string;
};

export const SETTLEMENT_INCREASE_REASONS: SettlementReasonOption[] = [
  { code: 'added_service', label: 'زيادة خدمة' },
  { code: 'client_count_change', label: 'تغيير عدد العميلات' },
  { code: 'delivery_fee_increase', label: 'زيادة سعر التوصيل' },
];

export const SETTLEMENT_DECREASE_REASONS: SettlementReasonOption[] = [
  { code: 'cancelled_service', label: 'إلغاء خدمة' },
  { code: 'client_count_change', label: 'تغيير عدد العميلات' },
  { code: 'delivery_fee_cancel', label: 'إلغاء سعر التوصيل' },
  { code: 'discount', label: 'تخفيض' },
];

export function settlementReasonLabelAr(code: string | null | undefined): string {
  const all = [...SETTLEMENT_INCREASE_REASONS, ...SETTLEMENT_DECREASE_REASONS];
  const found = all.find((r) => r.code === code);
  return found?.label ?? code ?? '—';
}
