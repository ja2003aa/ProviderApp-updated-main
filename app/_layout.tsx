import { StatusBar } from 'expo-status-bar';
import './rtl-setup';
import { Stack, useRouter, useSegments } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { PhoneRecaptchaProvider } from '../context/PhoneRecaptchaContext';
import { ChatNotificationProvider } from '../context/ChatNotificationContext';
import { DesignSystem } from '../utils/designSystem';
import { AnimatedSplashScreen } from '../components/AnimatedSplashScreen';
import { useNotificationDeepLinks } from '../hooks/useNotificationDeepLinks';
import { NotificationService } from '../lib/services/NotificationService';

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
    /** Expo Router can briefly have no segment after bundle — show welcome instead of a blank Stack */
    if (root === undefined) {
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
      router.replace('/welcome');
      return;
    }

    if (
      user &&
      (root === 'login' || root === 'provider-sign-in' || root === 'provider-register')
    ) {
      router.replace('/home');
    } else if (firebaseUser && user?.mustChangePassword && !onChangePassword) {
      router.replace('/change-password');
    } else if (firebaseUser && !user?.mustChangePassword && onChangePassword) {
      router.replace('/home');
    } else if (onPhoneProfilePending && root !== 'provider-sign-in' && root !== 'provider-register') {
      router.replace('/provider-sign-in');
    } else if (
      firebaseUser &&
      !user &&
      providerRegistrationInProgress &&
      root !== 'provider-register'
    ) {
      router.replace('/provider-register');
    }
  }, [firebaseUser, loading, segments, user, user?.mustChangePassword, providerRegistrationInProgress]);

  return (
    <AnimatedSplashScreen isAppReady={isReady}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: DesignSystem.colors.screenGrouped },
        }}
      />
    </AnimatedSplashScreen>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <PhoneRecaptchaProvider>
        <ChatNotificationProvider>
          <GestureHandlerRootView style={{ flex: 1, backgroundColor: DesignSystem.colors.screenGrouped }}>
            <RootLayoutNav />
          </GestureHandlerRootView>
        </ChatNotificationProvider>
      </PhoneRecaptchaProvider>
    </AuthProvider>
  );
}
