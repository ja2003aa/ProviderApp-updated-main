import { formatSar, SAR_SYMBOL, SAR_IN_PARENS, formatSarRange } from './currency/sar';

export const toEnglishDigits = (str: string): string => {
  if (typeof str !== 'string') return str;
  return str.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString());
};

/** Latin numerals (0-9) everywhere in the UI */
export const APP_NUMBER_LOCALE = 'en-US' as const;

/** Arabic month/day names with Latin numerals */
export const APP_ARABIC_DATE_LOCALE = 'ar-SA-u-nu-latn' as const;

export function formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
  if (!Number.isFinite(value)) return '-';
  return value.toLocaleString(APP_NUMBER_LOCALE, options);
}

export function formatCurrencySar(value: number): string {
  return formatSar(value);
}

export { formatSar, formatSarLtr, formatSarRange, formatSarRangeLtr, SAR_SYMBOL, SAR_IN_PARENS } from './currency/sar';
