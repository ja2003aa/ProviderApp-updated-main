const REFERRAL_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Uppercase alphanumeric referral code (4–20 chars). */
export function normalizeReferralCodeInput(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 20);
}

export function isValidReferralCodeFormat(code: string): boolean {
  return /^[A-Z0-9]{4,20}$/.test(code);
}

export function generateReferralCodeCandidate(stylistName?: string): string {
  let prefix = '';
  if (stylistName?.trim()) {
    const latin = stylistName
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9]/g, '')
      .toUpperCase()
      .slice(0, 3);
    if (latin.length >= 2) {
      prefix = latin;
    }
  }

  if (!prefix) {
    prefix = 'ZAY';
  }

  let suffix = '';
  for (let i = 0; i < 5; i += 1) {
    suffix += REFERRAL_ALPHABET[Math.floor(Math.random() * REFERRAL_ALPHABET.length)];
  }

  return `${prefix}${suffix}`.slice(0, 12);
}
