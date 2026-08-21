import Constants from 'expo-constants';

const DEFAULT_PROVIDER_JOIN_BASE = 'https://zaina-app.com/join';

function getProviderJoinWebBaseUrl(): string {
  const fromExtra = Constants.expoConfig?.extra?.providerJoinWebBaseUrl as string | undefined;
  if (fromExtra?.trim()) {
    return fromExtra.trim().replace(/\/$/, '');
  }
  return DEFAULT_PROVIDER_JOIN_BASE;
}

export function getProviderReferralShareUrl(referralCode: string): string {
  const code = referralCode.trim().toUpperCase();
  return `${getProviderJoinWebBaseUrl()}?ref=${encodeURIComponent(code)}`;
}

export function getProviderReferralDeepLink(referralCode: string): string {
  const code = referralCode.trim().toUpperCase();
  return `provider-app://provider-sign-in?ref=${encodeURIComponent(code)}`;
}

export function buildReferralShareMessage(referralCode: string): string {
  const url = getProviderReferralShareUrl(referralCode);
  return (
    `انضمي إلى زينة كخبيرة تجميل واستخدمي كود الدعوة:\n` +
    `${referralCode}\n\n` +
    `أو سجّلي عبر الرابط:\n${url}`
  );
}
