import { Redirect } from 'expo-router';

/**
 * Expo Router opens `/` here by default. We send everyone to the provider entry
 * welcome flow first; the real dashboard lives at `/home`.
 */
export default function RootIndex() {
  return <Redirect href="/welcome" />;
}
