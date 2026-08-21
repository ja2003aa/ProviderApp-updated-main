import React from 'react';
import { View } from 'react-native';
import { useSegments } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { useSubscriptionAccess } from '../../context/SubscriptionAccessContext';
import { SubscriptionExpiredBanner } from './SubscriptionExpiredBanner';
import { SubscriptionLockOverlay } from './SubscriptionLockOverlay';

const AUTH_ENTRY_SEGMENTS = new Set([
  'welcome',
  'login',
  'provider-sign-in',
  'provider-register',
  'change-password',
  'index',
]);

export function SubscriptionAccessGate({ children }: { children: React.ReactNode }) {
  const { user, firebaseUser } = useAuth();
  const { mode } = useSubscriptionAccess();
  const segments = useSegments();
  const root = segments[0] as string | undefined;
  const onAuthEntry = !root || AUTH_ENTRY_SEGMENTS.has(root);

  const signedIn = !!firebaseUser && !!user;
  const showChrome = signedIn && !onAuthEntry && !user.mustChangePassword;

  return (
    <View style={{ flex: 1 }}>
      {/* In the layout flow rather than floating on top: an overlay at the top of
          every screen would sit over the header row and swallow taps on it. */}
      {showChrome && mode === 'banner' ? <SubscriptionExpiredBanner /> : null}
      <View style={{ flex: 1 }}>{children}</View>
      {showChrome && mode === 'locked' ? <SubscriptionLockOverlay /> : null}
    </View>
  );
}
