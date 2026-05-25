import { Stack, useRouter, useSegments } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { I18nManager, View, ActivityIndicator, Text } from 'react-native';
import { useEffect } from 'react';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { PhoneRecaptchaProvider } from '../context/PhoneRecaptchaContext';
import { DesignSystem } from '../utils/designSystem';

I18nManager.allowRTL(true);
I18nManager.forceRTL(true);
I18nManager.swapLeftAndRightInRTL(true);

const ACCENT = DesignSystem.colors.primary;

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

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: DesignSystem.colors.background }}>
        <ActivityIndicator size="large" color={ACCENT} />
        <Text style={{ marginTop: 16, fontFamily: 'System', color: '#666' }}>جاري التحميل...</Text>
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: DesignSystem.colors.background },
      }}
    />
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <PhoneRecaptchaProvider>
        <GestureHandlerRootView style={{ flex: 1, backgroundColor: DesignSystem.colors.background }}>
          <RootLayoutNav />
        </GestureHandlerRootView>
      </PhoneRecaptchaProvider>
    </AuthProvider>
  );
}
