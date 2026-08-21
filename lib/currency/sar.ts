/** Official Saudi Riyal sign (Unicode U+20C1). Prefer `SarSymbol` image in UI. */
export const SAR_SYMBOL = '\u20C1';

/** Readable fallback for plain Text / alerts when the Unicode glyph is unavailable. */
export const SAR_TEXT_SYMBOL = 'ر.س';

export const SAR_IN_PARENS = `(${SAR_TEXT_SYMBOL})`;

const APP_NUMBER_LOCALE = 'en-US' as const;
const SAR_THIN_SPACE = '\u2009';

export type FormatSarOptions = {
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
};

function formatAmount(value: number, options?: Intl.NumberFormatOptions): string {
  if (!Number.isFinite(value)) return '-';
  return value.toLocaleString(APP_NUMBER_LOCALE, options);
}

function buildFormattedAmount(value: number, options?: FormatSarOptions): string {
  const nfOptions: Intl.NumberFormatOptions = {};
  if (options?.minimumFractionDigits !== undefined) {
    nfOptions.minimumFractionDigits = options.minimumFractionDigits;
  }
  if (options?.maximumFractionDigits !== undefined) {
    nfOptions.maximumFractionDigits = options.maximumFractionDigits;
  }

  return Object.keys(nfOptions).length > 0
    ? formatAmount(value, nfOptions)
    : formatAmount(value);
}

/**
 * RTL UI string: when parent Text is right-aligned, symbol-before-amount in the
 * character stream places the amount on the right edge with the symbol to its left.
 */
export function formatSar(value: number, options?: FormatSarOptions): string {
  if (!Number.isFinite(value)) return `—${SAR_THIN_SPACE}${SAR_TEXT_SYMBOL}`;

  const formatted = buildFormattedAmount(value, options);
  return `${SAR_TEXT_SYMBOL}${SAR_THIN_SPACE}${formatted}`;
}

export function formatSarRange(min: number, max: number): string {
  return `${SAR_TEXT_SYMBOL}${SAR_THIN_SPACE}${formatAmount(min)} - ${formatAmount(max)}`;
}

/** LTR contexts (e.g. left-aligned HTML export): amount then symbol. */
export function formatSarLtr(value: number, options?: FormatSarOptions): string {
  if (!Number.isFinite(value)) return `— ${SAR_TEXT_SYMBOL}`;

  const formatted = buildFormattedAmount(value, options);
  return `${formatted} ${SAR_TEXT_SYMBOL}`;
}

export function formatSarRangeLtr(min: number, max: number): string {
  return `${formatAmount(min)} - ${formatAmount(max)} ${SAR_TEXT_SYMBOL}`;
}
