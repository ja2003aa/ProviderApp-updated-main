import Constants from 'expo-constants';
import { Linking, Platform } from 'react-native';

type CustomerAppConfig = {
  schemeUrl?: string;
  webUrl?: string;
  iosStoreUrl?: string;
  androidStoreUrl?: string;
};

function getCustomerAppConfig(): CustomerAppConfig {
  const extra = Constants.expoConfig?.extra as { customerApp?: CustomerAppConfig } | undefined;
  return extra?.customerApp ?? {};
}

/** Open the customer (client) app or its store / web fallback. */
export async function openCustomerApp(): Promise<void> {
  const { schemeUrl, webUrl, iosStoreUrl, androidStoreUrl } = getCustomerAppConfig();

  const candidates = [
    schemeUrl,
    Platform.OS === 'ios' ? iosStoreUrl : androidStoreUrl,
    webUrl,
  ].filter((url): url is string => typeof url === 'string' && url.length > 0);

  for (const url of candidates) {
    try {
      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) {
        await Linking.openURL(url);
        return;
      }
    } catch {
      // try next candidate
    }
  }

  if (webUrl) {
    await Linking.openURL(webUrl);
  }
}
