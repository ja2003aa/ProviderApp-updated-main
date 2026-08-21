import type { Timestamp } from 'firebase/firestore';

export type PromoDiscountType = 'percent' | 'amount';

export type PromoCodeStatus =
  | 'active'
  | 'paused'
  | 'scheduled'
  | 'expired'
  | 'exhausted'
  | 'inactive';

export type StylistPromoCode = {
  id: string;
  code: string;
  discountType: PromoDiscountType;
  value: number;
  isActive?: boolean;
  label?: string | null;
  minOrderTotal?: number | null;
  maxUsesPerUser?: number | null;
  maxTotalUses?: number | null;
  usageCount?: number;
  startAt?: Timestamp | Date | null;
  endAt?: Timestamp | Date | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  lastUsedAt?: Timestamp | null;
};

export type PromoCodeEditorPayload = {
  code: string;
  label?: string;
  discountType: PromoDiscountType;
  value: number;
  isActive: boolean;
  minOrderTotal?: string | number | null;
  maxUsesPerUser?: string | number | null;
  maxTotalUses?: string | number | null;
  startAt?: Date | null;
  endAt?: Date | null;
};

export type PromoQuickTemplate = {
  id: string;
  title: string;
  subtitle: string;
  discountType: PromoDiscountType;
  value: number;
  maxUsesPerUser?: number;
  durationDays?: number;
};

const PROMO_CODE_PATTERN = /^[A-Z0-9_-]{3,24}$/;

export function normalizePromoCodeInput(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

export function isValidPromoCodeFormat(code: string): boolean {
  return PROMO_CODE_PATTERN.test(normalizePromoCodeInput(code));
}

export function generatePromoCodeSuggestion(): string {
  const token = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `ZAINA${token}`;
}

function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (typeof (value as Timestamp).toDate === 'function') {
    return (value as Timestamp).toDate();
  }
  if (value instanceof Date) return value;
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatPromoDiscountLabel(promo: Pick<StylistPromoCode, 'discountType' | 'value'>): string {
  const safeValue = Number(promo.value) || 0;
  if (promo.discountType === 'amount') {
    return `${safeValue} ر.س`;
  }
  return `${safeValue}%`;
}

export function resolvePromoCodeStatus(promo: StylistPromoCode | null | undefined, now = new Date()): PromoCodeStatus {
  if (!promo) return 'inactive';

  const usageCount = Number(promo.usageCount || 0);
  const maxTotalUses =
    promo.maxTotalUses != null && promo.maxTotalUses !== ('' as unknown)
      ? Number(promo.maxTotalUses)
      : null;

  if (maxTotalUses != null && usageCount >= maxTotalUses) {
    return 'exhausted';
  }

  if (promo.isActive === false) {
    return 'paused';
  }

  const startAt = toDate(promo.startAt);
  const endAt = toDate(promo.endAt);

  if (startAt && now < startAt) {
    return 'scheduled';
  }

  if (endAt && now > endAt) {
    return 'expired';
  }

  return 'active';
}

export function getPromoCodeStatusMeta(status: PromoCodeStatus) {
  switch (status) {
    case 'active':
      return { label: 'نشط', color: '#1F8A4C', background: 'rgba(31, 138, 76, 0.12)' };
    case 'paused':
      return { label: 'متوقف', color: '#8E8E93', background: 'rgba(142, 142, 147, 0.14)' };
    case 'scheduled':
      return { label: 'لم يبدأ', color: '#B7791F', background: 'rgba(183, 121, 31, 0.14)' };
    case 'expired':
      return { label: 'منتهي', color: '#C24141', background: 'rgba(194, 65, 65, 0.12)' };
    case 'exhausted':
      return { label: 'مكتمل', color: '#6B4FA3', background: 'rgba(0, 0, 0, 0.06)' };
    default:
      return { label: 'غير مفعّل', color: '#8E8E93', background: 'rgba(142, 142, 147, 0.14)' };
  }
}

export function formatPromoUsageLabel(promo: StylistPromoCode): string {
  const usageCount = Number(promo.usageCount || 0);
  const maxTotalUses =
    promo.maxTotalUses != null && promo.maxTotalUses !== ('' as unknown)
      ? Number(promo.maxTotalUses)
      : null;

  if (maxTotalUses != null) {
    return `${usageCount}/${maxTotalUses} استخدام`;
  }

  if (usageCount > 0) {
    return `${usageCount} ${usageCount === 1 ? 'استخدام' : 'استخدامات'}`;
  }

  return 'لم يُستخدم بعد';
}

export function buildPromoShareMessage(
  code: string,
  discountLabel: string,
  stylistName: string
): string {
  const name = String(stylistName || '').trim() || 'خبيرتك';
  return `استخدمي كود ${code} واحصلي على خصم ${discountLabel} عند الحجز مع ${name} عبر زينة ✨`;
}

export const PROMO_QUICK_TEMPLATES: PromoQuickTemplate[] = [
  {
    id: 'welcome',
    title: 'ترحيب',
    subtitle: '10% · مرة واحدة لكل عميلة',
    discountType: 'percent',
    value: 10,
    maxUsesPerUser: 1,
  },
  {
    id: 'weekend',
    title: 'نهاية الأسبوع',
    subtitle: '15% · صالح 3 أيام',
    discountType: 'percent',
    value: 15,
    durationDays: 3,
  },
  {
    id: 'vip',
    title: 'مبلغ ثابت',
    subtitle: '50 ر.س',
    discountType: 'amount',
    value: 50,
  },
];
