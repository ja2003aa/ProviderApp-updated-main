import Constants from 'expo-constants';
import { Alert, Linking } from 'react-native';

function readBillingPortalUrl(): string {
  const extra = Constants.expoConfig?.extra as
    | { billingPortalUrl?: string }
    | undefined;
  const fromExtra = extra?.billingPortalUrl?.trim() || '';
  const fromEnv = String(process.env.EXPO_PUBLIC_BILLING_PORTAL_URL || '').trim();
  return fromEnv || fromExtra;
}

export async function openBillingPortal(): Promise<void> {
  const url = readBillingPortalUrl();
  if (!url) {
    Alert.alert(
      'تفعيل الاشتراك',
      'افتحي صفحة الفوترة من المتصفح لتجديد الاشتراك.'
    );
    return;
  }
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('تعذّر الفتح', 'تعذر فتح صفحة الفوترة. جرّبي مرة أخرى.');
  }
}
