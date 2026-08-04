import React from 'react';
import { View, Text, Pressable, StyleSheet, SafeAreaView, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  useFonts,
  NotoNaskhArabic_400Regular,
  NotoNaskhArabic_600SemiBold,
  NotoNaskhArabic_700Bold,
} from '@expo-google-fonts/noto-naskh-arabic';
import { DesignSystem } from '../utils/designSystem';
import { useAuth } from '../context/AuthContext';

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
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={ACCENT} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.inner}>
        <View style={styles.header}>
          <Ionicons name="storefront-outline" size={72} color={ACCENT} />
          <Text style={styles.title}>مرحباً بكِ</Text>
          <Text style={styles.subtitle}>تطبيق مزوّدي الخدمة والإدارة</Text>
        </View>

        {isSignedIn ? (
          <>
            <Text style={styles.signedInHint}>
              أنتِ مسجّلة الدخول بالفعل. يمكنكِ المتابعة إلى لوحة التحكم، أو تسجيل الخروج لتجربة شاشة الترحيب
              وتسجيل الدخول برقم الجوال.
            </Text>
            <Pressable
              style={({ pressed }) => [styles.primaryBtn, pressed && styles.btnPressed]}
              onPress={() => router.replace('/home')}
            >
              <Ionicons name="home-outline" size={22} color="#fff" />
              <Text style={styles.primaryBtnText}>متابعة إلى التطبيق</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.secondaryBtn, pressed && styles.btnPressed]}
              onPress={() => signOut()}
            >
              <Ionicons name="log-out-outline" size={22} color={ACCENT} />
              <Text style={styles.secondaryBtnText}>تسجيل الخروج</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Pressable
              style={({ pressed }) => [styles.primaryBtn, pressed && styles.btnPressed]}
              onPress={() => router.push('/provider-sign-in')}
            >
              <Ionicons name="log-in-outline" size={22} color="#fff" />
              <Text style={styles.primaryBtnText}>تسجيل الدخول</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [styles.secondaryBtn, pressed && styles.btnPressed]}
              onPress={() => router.push('/provider-register')}
            >
              <Ionicons name="add-circle-outline" size={22} color={ACCENT} />
              <Text style={styles.secondaryBtnText}>تسجيل نشاط تجاري جديد</Text>
            </Pressable>
          </>
        )}

        <Pressable
          style={({ pressed }) => [styles.devLink, pressed && styles.btnPressed]}
          onPress={() => router.push('/login')}
          hitSlop={16}
          accessibilityRole="button"
          accessibilityLabel="دخول المطوّر"
        >
          <Text style={styles.devLinkText}>دخول المطوّر (بريد وكلمة مرور)</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#ffffff' },
  inner: { flex: 1, paddingHorizontal: 28, justifyContent: 'center', zIndex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { alignItems: 'center', marginBottom: 40 },
  title: {
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 26,
    color: '#333333',
    marginTop: 16,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 15,
    color: '#666',
    marginTop: 8,
    textAlign: 'center',
  },
  signedInHint: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    color: '#555',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 20,
    paddingHorizontal: 8,
  },
  primaryBtn: {
    backgroundColor: ACCENT,
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: 'row',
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
    flexDirection: 'row',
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
  btnPressed: { opacity: 0.75 },
  devLink: {
    alignSelf: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
    minHeight: 44,
    justifyContent: 'center',
  },
  devLinkText: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 13,
    color: '#9884b4',
    textDecorationLine: 'underline',
    textAlign: 'center',
  },
});
