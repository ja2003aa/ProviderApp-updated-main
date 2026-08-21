import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import {
  useFonts,
  NotoNaskhArabic_400Regular,
  NotoNaskhArabic_600SemiBold,
  NotoNaskhArabic_700Bold,
} from '@expo-google-fonts/noto-naskh-arabic';
import { DesignSystem } from '../utils/designSystem';
import { useAuth } from '../context/AuthContext';
import { Logo } from '../components/ui/Logo';

const ACCENT = DesignSystem.colors.primary;

export default function WelcomeScreen() {
  const router = useRouter();
  const { firebaseUser, user, signOut } = useAuth();
  const isSignedIn = !!firebaseUser && !!user;
  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  if (!fontsLoaded) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={ACCENT} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.inner}>
        <View style={styles.header}>
          <Logo size={96} finish="flat" />
          <Text style={styles.title}>مرحباً بكِ</Text>
          <Text style={styles.subtitle}>زينة لخبيرات التجميل</Text>
        </View>

        {isSignedIn ? (
          <>
            <Text style={styles.signedInHint}>
              أنتِ مسجّلة الدخول بالفعل. يمكنكِ المتابعة إلى لوحة التحكم، أو تسجيل الخروج لتجربة
              شاشة الترحيب وتسجيل الدخول برقم الجوال.
            </Text>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => router.replace('/home')}
              activeOpacity={0.85}
            >
              <Ionicons name="home-outline" size={22} color="#fff" />
              <Text style={styles.primaryBtnText}>متابعة إلى التطبيق</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() => signOut()}
              activeOpacity={0.85}
            >
              <Ionicons name="log-out-outline" size={22} color={ACCENT} />
              <Text style={styles.secondaryBtnText}>تسجيل الخروج</Text>
            </TouchableOpacity>
          </>
        ) : (
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => router.push('/provider-sign-in')}
            activeOpacity={0.85}
          >
            <Ionicons name="log-in-outline" size={22} color="#fff" />
            <Text style={styles.primaryBtnText}>تسجيل الدخول</Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  inner: { flex: 1, paddingHorizontal: 28, justifyContent: 'center' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { alignItems: 'center', marginBottom: 40 },
  title: {
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 26,
    color: '#241b49',
    marginTop: 20,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 18,
    color: '#666',
    marginTop: 10,
    textAlign: 'center',
  },
  signedInHint: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 20,
    paddingHorizontal: 8,
  },
  primaryBtn: {
    backgroundColor: ACCENT,
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 14,
  },
  primaryBtnText: {
    color: '#fff',
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 17,
  },
  secondaryBtn: {
    borderWidth: 1.5,
    borderColor: ACCENT,
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 24,
  },
  secondaryBtnText: {
    color: ACCENT,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 17,
  },
});
