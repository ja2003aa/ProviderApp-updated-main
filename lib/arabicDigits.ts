export function normalizeArabicDigits(value: string): string {
  const ar = "٠١٢٣٤٥٦٧٨٩";
  return value.replace(/[٠-٩]/g, (d) => String(ar.indexOf(d)));
}

export function withArabicDigitNormalization(setter: (v: string) => void) {
  return (text: string) => setter(normalizeArabicDigits(text));
}

