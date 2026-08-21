import { StatusBar } from 'expo-status-bar';
import './rtl-setup';
import { Stack, useRouter, useSegments } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useEffect, useRef, useState } from 'react';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { PlatformSettingsProvider } from '../context/PlatformSettingsContext';
import { PlatformAccessGate } from '../components/platform/PlatformAccessGate';
import { ChatNotificationProvider } from '../context/ChatNotificationContext';
import { SubscriptionAccessProvider } from '../context/SubscriptionAccessContext';
import { SubscriptionAccessGate } from '../components/billing/SubscriptionAccessGate';
import { DesignSystem } from '../utils/designSystem';
import { AnimatedSplashScreen } from '../components/AnimatedSplashScreen';
import { useNotificationDeepLinks } from '../hooks/useNotificationDeepLinks';
import { NotificationService } from '../lib/services/NotificationService';
import { TapOverlayProvider, TapTouchCapture } from '../components/DemoTapOverlay';
import {
  finishProviderAuthAttempt,
  getActiveProviderAuthAttemptId,
  traceProviderAuthEvent,
} from '../lib/auth/provider-auth-trace';

const AUTH_ENTRY_SEGMENTS = new Set([
  'welcome',
  'login',
  'provider-sign-in',
  'provider-register',
  'change-password',
]);

function RootLayoutNav() {
  const { firebaseUser, loading, user, providerRegistrationInProgress } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  const [isReady, setIsReady] = useState(false);
  const lastObservedRootRef = useRef<string | undefined>(undefined);

  useNotificationDeepLinks(!!firebaseUser && !!user && isReady);

  useEffect(() => {
    if (!loading) {
      setIsReady(true);
    }
  }, [loading]);

  useEffect(() => {
    if (!firebaseUser || !user?.id) return;
    const salonId = user.stylistId || user.id;
    NotificationService.getInstance()
      .persistPushTokenForUser(user.id, salonId)
      .catch((err) => console.warn('Push token sync on app ready failed:', err));
  }, [firebaseUser, user?.id, user?.stylistId]);

  useEffect(() => {
    if (loading) return;

    const root = segments[0] as string | undefined;
    const attemptId = getActiveProviderAuthAttemptId();
    if (root !== lastObservedRootRef.current) {
      traceProviderAuthEvent(
        'AUTH_ROUTE_OBSERVED',
        { route: root || 'undefined', hasFirebaseUser: !!firebaseUser, hasProviderUser: !!user },
        attemptId
      );
      lastObservedRootRef.current = root;
    }

    if (firebaseUser && user?.id && (root === '(tabs)' || root === 'home')) {
      finishProviderAuthAttempt('AUTH_LOGIN_COMPLETED', {
        uid: firebaseUser.uid,
        stylistId: user.stylistId || 'missing',
        route: root,
      });
    }

    /** Expo Router can briefly have no segment after bundle — show welcome instead of a blank Stack */
    if (root === undefined) {
      traceProviderAuthEvent('AUTH_NAVIGATION_REDIRECTED', { route: '/welcome', reason: 'no_segment' }, attemptId);
      router.replace('/welcome');
      return;
    }

    const inAuthEntry = AUTH_ENTRY_SEGMENTS.has(root);
    const onChangePassword = root === 'change-password';
    const onIndex = root === 'index';

    const onPhoneProfilePending =
      !!firebaseUser &&
      !user &&
      !!firebaseUser.phoneNumber &&
      !providerRegistrationInProgress;

    if (!firebaseUser) {
      if (inAuthEntry || onIndex) {
        return;
      }
      traceProviderAuthEvent('AUTH_NAVIGATION_REDIRECTED', { route: '/welcome', reason: 'signed_out' }, attemptId);
      router.replace('/welcome');
      return;
    }

    if (
      user &&
      (root === 'login' || root === 'provider-sign-in' || root === 'provider-register')
    ) {
      traceProviderAuthEvent('AUTH_NAVIGATION_REDIRECTED', { route: '/home', reason: 'session_ready' }, attemptId);
      router.replace('/home');
    } else if (firebaseUser && user?.mustChangePassword && !onChangePassword) {
      traceProviderAuthEvent('AUTH_NAVIGATION_REDIRECTED', { route: '/change-password', reason: 'password_change_required' }, attemptId);
      router.replace('/change-password');
    } else if (firebaseUser && !user?.mustChangePassword && onChangePassword) {
      traceProviderAuthEvent('AUTH_NAVIGATION_REDIRECTED', { route: '/home', reason: 'password_change_complete' }, attemptId);
      router.replace('/home');
    } else if (onPhoneProfilePending && root !== 'provider-sign-in' && root !== 'provider-register') {
      traceProviderAuthEvent('AUTH_NAVIGATION_REDIRECTED', { route: '/provider-sign-in', reason: 'provider_profile_missing' }, attemptId);
      router.replace('/provider-sign-in');
    } else if (
      firebaseUser &&
      !user &&
      providerRegistrationInProgress &&
      root !== 'provider-register'
    ) {
      traceProviderAuthEvent('AUTH_NAVIGATION_REDIRECTED', { route: '/provider-register', reason: 'registration_in_progress' }, attemptId);
      router.replace('/provider-register');
    }
  }, [firebaseUser, loading, segments, user, user?.mustChangePassword, providerRegistrationInProgress]);

  return (
    <TapTouchCapture>
      <AnimatedSplashScreen isAppReady={isReady}>
        <StatusBar style="dark" />
        <SubscriptionAccessGate>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: DesignSystem.colors.screenGrouped },
            }}
          >
            <Stack.Screen name="welcome" options={{ gestureEnabled: false }} />
            <Stack.Screen name="provider-sign-in" options={{ gestureEnabled: false }} />
          </Stack>
        </SubscriptionAccessGate>
      </AnimatedSplashScreen>
    </TapTouchCapture>
  );
}

export default function RootLayout() {
  return (
    <TapOverlayProvider>
      <PlatformSettingsProvider>
      <AuthProvider>
          <ChatNotificationProvider>
            <SubscriptionAccessProvider>
              <GestureHandlerRootView style={{ flex: 1, backgroundColor: DesignSystem.colors.screenGrouped }}>
                <RootLayoutNav />
                <PlatformAccessGate />
              </GestureHandlerRootView>
            </SubscriptionAccessProvider>
          </ChatNotificationProvider>
      </AuthProvider>
      </PlatformSettingsProvider>
    </TapOverlayProvider>
  );
}
