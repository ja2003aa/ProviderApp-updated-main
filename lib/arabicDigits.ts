export function normalizeArabicDigits(value: string): string {
  const ar = "٠١٢٣٤٥٦٧٨٩";
  return value.replace(/[٠-٩]/g, (d) => String(ar.indexOf(d)));
}

/** English digits + optional single decimal separator (for price fields). */
export function sanitizeDecimalPriceInput(value: string): string {
  let text = normalizeArabicDigits(value).replace(/،/g, ".").replace(/,/g, ".");
  text = text.replace(/[^\d.]/g, "");
  const dot = text.indexOf(".");
  if (dot !== -1) {
    text = text.slice(0, dot + 1) + text.slice(dot + 1).replace(/\./g, "");
  }
  return text;
}

export function withArabicDigitNormalization(setter: (v: string) => void) {
  return (text: string) => setter(normalizeArabicDigits(text));
}

/** Normalize Arabic (and mixed) text for reliable search matching. */
export function normalizeArabicSearchText(value: string): string {
  return normalizeArabicDigits(value)
    .normalize('NFC')
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[\u200E\u200F\u202A-\u202E]/g, '')
    .replace(/\u0640/g, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ـ/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function arabicSearchIncludes(haystack: string, needle: string): boolean {
  const normalizedHaystack = normalizeArabicSearchText(haystack);
  const normalizedNeedle = normalizeArabicSearchText(needle);
  if (!normalizedNeedle) return true;
  return normalizedHaystack.includes(normalizedNeedle);
}

