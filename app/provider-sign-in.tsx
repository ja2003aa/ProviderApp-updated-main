import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import type { ConfirmationResult } from 'firebase/auth';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  useFonts,
  NotoNaskhArabic_400Regular,
  NotoNaskhArabic_600SemiBold,
  NotoNaskhArabic_700Bold,
} from '@expo-google-fonts/noto-naskh-arabic';
import { DesignSystem } from '../utils/designSystem';
import { startProviderPhoneSignIn } from '../lib/auth/provider-phone-auth';
import { firebaseAuthApi } from '../lib/auth/firebase-auth';
import { auth } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { usePhoneRecaptchaRef } from '../context/PhoneRecaptchaContext';
import {
  getPostAuthRouteForAccountStatus,
  normalizeToE164,
} from '../lib/provider/provider-stylist-auth';

const ACCENT = DesignSystem.colors.primary;

type Step = 'phone' | 'otp';

export default function ProviderSignInScreen() {
  const router = useRouter();
  const { refreshUser, signOut } = useAuth();
  const recaptchaRef = usePhoneRecaptchaRef();
  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [noBusiness, setNoBusiness] = useState(false);

  const phoneE164 = () => normalizeToE164(phone);

  const handleSendCode = async () => {
    const p = phoneE164();
    if (!p.startsWith('+') || p.length < 10) {
      Alert.alert('تنبيه', 'الرجاء إدخال رقم بصيغة دولية، مثال: +9665xxxxxxxx');
      return;
    }
    try {
      setLoading(true);
      setNoBusiness(false);
      const verifier = recaptchaRef.current;
      if (!verifier) {
        throw new Error('RECAPTCHA_NOT_READY');
      }
      const c = await startProviderPhoneSignIn(p, verifier);
      setConfirmation(c);
      setStep('otp');
    } catch (e: any) {
      const msg =
        e?.message === 'RECAPTCHA_NOT_READY'
          ? 'جاري تهيئة التحقق. حاولي مرة أخرى بعد لحظة.'
          : e?.message || 'تعذر إرسال الرمز';
      Alert.alert('خطأ', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    if (!confirmation || !otp.trim()) {
      Alert.alert('تنبيه', 'الرجاء إدخال رمز التحقق');
      return;
    }
    try {
      setLoading(true);
      await confirmation.confirm(otp.trim());
      const uid = auth.currentUser?.uid;
      if (!uid) {
        throw new Error('لم يتم تسجيل الدخول');
      }
      const userRow = await firebaseAuthApi.getUserData(uid);
      if (!userRow) {
        await firebaseAuthApi.signOut();
        setNoBusiness(true);
        setStep('phone');
        setOtp('');
        setConfirmation(null);
        return;
      }
      const loaded = await refreshUser();
      router.replace(getPostAuthRouteForAccountStatus(loaded?.accountStatus));
    } catch (e: any) {
      const msg = e?.message || 'رمز غير صحيح';
      Alert.alert('خطأ', msg);
    } finally {
      setLoading(false);
    }
  };

  const goRegister = async () => {
    setNoBusiness(false);
    try {
      await signOut();
    } catch {
      /* ignore */
    }
    router.replace('/provider-register');
  };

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
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-forward" size={24} color="#241b49" />
          </TouchableOpacity>
          <Text style={styles.screenTitle}>تسجيل الدخول</Text>
        </View>

        <View style={styles.content}>
          {noBusiness ? (
            <View style={styles.card}>
              <Ionicons name="alert-circle-outline" size={48} color="#c47a00" />
              <Text style={styles.noBizTitle}>
                No business account is linked to this phone number.
              </Text>
              <Text style={styles.noBizBody}>
                لم يُعثر على مستند stylist لهذا الرقم. يمكنكِ تسجيل نشاط تجاري جديد بعد التحقق من الجوال.
              </Text>
              <TouchableOpacity style={styles.primaryBtn} onPress={goRegister}>
                <Text style={styles.primaryBtnText}>تسجيل نشاط تجاري جديد</Text>
              </TouchableOpacity>
            </View>
          ) : step === 'phone' ? (
            <>
              <Text style={styles.label}>رقم الجوال (دولي)</Text>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                style={styles.input}
                placeholder="+9665xxxxxxxx"
                keyboardType="phone-pad"
                textAlign="right"
                autoCapitalize="none"
              />
              <Text style={styles.hint}>للتطوير: استخدمي أرقام الاختبار من Firebase Console مع رمز OTP
                الثابت.</Text>
              <TouchableOpacity
                style={[styles.primaryBtn, loading && styles.disabled]}
                onPress={handleSendCode}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryBtnText}>إرسال رمز التحقق</Text>
                )}
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.label}>رمز التحقق</Text>
              <TextInput
                value={otp}
                onChangeText={setOtp}
                style={styles.input}
                placeholder="••••••"
                keyboardType="number-pad"
                textAlign="center"
                maxLength={8}
              />
              <TouchableOpacity
                style={[styles.primaryBtn, loading && styles.disabled]}
                onPress={handleVerify}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryBtnText}>تأكيد والدخول</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setStep('phone')} style={styles.linkBtn}>
                <Text style={styles.linkText}>تغيير الرقم</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  backBtn: { padding: 8 },
  screenTitle: {
    flex: 1,
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 20,
    color: '#241b49',
    textAlign: 'center',
    marginRight: -40,
  },
  content: { flex: 1, paddingHorizontal: 24, paddingTop: 16 },
  label: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 14,
    color: '#6b5a84',
    marginBottom: 8,
    textAlign: 'right',
  },
  input: {
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    padding: 16,
    fontSize: 17,
    fontFamily: 'NotoNaskhArabic_400Regular',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    marginBottom: 12,
    color: '#241b49',
  },
  hint: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 12,
    color: '#888',
    textAlign: 'right',
    marginBottom: 20,
  },
  primaryBtn: {
    backgroundColor: ACCENT,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryBtnText: {
    color: '#fff',
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 16,
  },
  disabled: { opacity: 0.6 },
  linkBtn: { marginTop: 20, alignSelf: 'center' },
  linkText: { fontFamily: 'NotoNaskhArabic_400Regular', color: ACCENT, fontSize: 15 },
  card: {
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ece6f5',
  },
  noBizTitle: {
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 17,
    color: '#241b49',
    textAlign: 'center',
    marginTop: 12,
  },
  noBizBody: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    color: '#555',
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 22,
  },
});
