/** Convert Arabic-Indic and Eastern Arabic digits to ASCII 0-9. */
export function toAsciiDigits(raw: string): string {
  return String(raw || '')
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0));
}

export function digitsOnly(raw: string): string {
  return toAsciiDigits(raw).replace(/\D/g, '');
}

/**
 * Normalize a Saudi mobile input to E.164 (+9665xxxxxxxx).
 */
export function normalizeToE164(raw: string): string {
  const trimmed = toAsciiDigits(String(raw || '')).trim().replace(/\s/g, '');
  if (!trimmed) return '';

  if (trimmed.startsWith('+')) {
    const plusDigits = digitsOnly(trimmed);
    return plusDigits ? `+${plusDigits}` : trimmed;
  }
  if (trimmed.startsWith('00')) return `+${digitsOnly(trimmed.slice(2))}`;

  const digits = digitsOnly(trimmed);
  if (digits.length === 9 && digits.startsWith('5')) return `+966${digits}`;
  if (digits.length === 8) return `+9665${digits}`;
  if (digits.startsWith('966')) return `+${digits}`;
  if (digits.startsWith('05') && digits.length === 10) return `+966${digits.slice(1)}`;

  return trimmed;
}

/** Saudi mobile digits from the sign-in field (9 digits with leading 5, or 8 local digits). */
export function saudiLocalDigitsToE164(digits: string): string {
  return normalizeToE164(digits);
}

export function isValidSaudiMobileE164(phoneE164: string): boolean {
  return /^\+9665[0-9]{8}$/.test(phoneE164);
}
