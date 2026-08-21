import { formatSar, SAR_SYMBOL, SAR_IN_PARENS, formatSarRange } from './currency/sar';

const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩';
const EXTENDED_ARABIC_INDIC = '۰۱۲۳۴۵۶۷۸۹';

export const GREGORIAN_MONTHS_AR = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
] as const;

export const WEEKDAYS_AR = [
  'الأحد',
  'الاثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
] as const;

/** Latin numerals (0-9) everywhere in the UI */
export const APP_NUMBER_LOCALE = 'en-US' as const;

/** Gregorian calendar + Latin digits. Never use ar-SA (defaults to Hijri on iOS). */
export const APP_ARABIC_DATE_LOCALE = 'ar-u-ca-gregory-nu-latn' as const;

export function toWesternDigits(value: unknown): string {
  if (value == null) return '';
  return String(value).replace(/[٠-٩۰-۹]/g, (ch) => {
    const ar = ARABIC_INDIC.indexOf(ch);
    if (ar >= 0) return String(ar);
    const fa = EXTENDED_ARABIC_INDIC.indexOf(ch);
    return fa >= 0 ? String(fa) : ch;
  });
}

export const toEnglishDigits = (str: string): string => toWesternDigits(str);

function asDate(value: Date | string | number | null | undefined): Date | null {
  if (value == null || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function getGregorianMonthName(date: Date): string {
  return GREGORIAN_MONTHS_AR[date.getMonth()];
}

export function getArabicWeekdayName(date: Date): string {
  return WEEKDAYS_AR[date.getDay()];
}

/** 8 أغسطس 2026 */
export function formatGregorianDate(value: Date | string | number | null | undefined): string {
  const date = asDate(value);
  if (!date) return '—';
  return toWesternDigits(
    `${date.getDate()} ${getGregorianMonthName(date)} ${date.getFullYear()}`
  );
}

/** السبت 8 أغسطس 2026 */
export function formatGregorianDateLong(
  value: Date | string | number | null | undefined
): string {
  const date = asDate(value);
  if (!date) return '—';
  return toWesternDigits(
    `${getArabicWeekdayName(date)} ${date.getDate()} ${getGregorianMonthName(date)} ${date.getFullYear()}`
  );
}

/** 3:30 م */
export function formatAppTime(value: Date | string | number | null | undefined): string {
  const date = asDate(value);
  if (!date) return '—';
  let hours = date.getHours();
  const minutes = date.getMinutes();
  const period = hours >= 12 ? 'م' : 'ص';
  hours = hours % 12 || 12;
  return toWesternDigits(`${hours}:${String(minutes).padStart(2, '0')} ${period}`);
}

/** 8 أغسطس 2026، 3:30 م */
export function formatGregorianDateTime(
  value: Date | string | number | null | undefined
): string {
  const date = asDate(value);
  if (!date) return '—';
  return `${formatGregorianDate(date)}، ${formatAppTime(date)}`;
}

/** أغسطس 2026 */
export function formatGregorianMonthYear(
  value: Date | string | number | null | undefined
): string {
  const date = asDate(value);
  if (!date) return '—';
  return toWesternDigits(`${getGregorianMonthName(date)} ${date.getFullYear()}`);
}

/** 8 أغسطس */
export function formatGregorianDayMonth(
  value: Date | string | number | null | undefined
): string {
  const date = asDate(value);
  if (!date) return '—';
  return toWesternDigits(`${date.getDate()} ${getGregorianMonthName(date)}`);
}

export function formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
  if (!Number.isFinite(value)) return '-';
  return toWesternDigits(value.toLocaleString(APP_NUMBER_LOCALE, options));
}

export function formatCurrencySar(value: number): string {
  return formatSar(value);
}

export { formatSar, formatSarLtr, formatSarRange, formatSarRangeLtr, SAR_SYMBOL, SAR_IN_PARENS } from './currency/sar';
