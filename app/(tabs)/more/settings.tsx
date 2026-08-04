import { Redirect } from 'expo-router';

/** @deprecated Use /more/support — kept for old links. */
export default function SettingsPageRedirect() {
  return <Redirect href="/more/support" />;
}
