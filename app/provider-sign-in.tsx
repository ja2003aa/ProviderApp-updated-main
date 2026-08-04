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
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  useFonts,
  NotoNaskhArabic_400Regular,
  NotoNaskhArabic_600SemiBold,
  NotoNaskhArabic_700Bold,
} from '@expo-google-fonts/noto-naskh-arabic';
import { DesignSystem } from '../utils/designSystem';
import { BackButton } from '../components/ui';
import { sendAuthenticaOtp, verifyAuthenticaOtpAndSignIn } from '../lib/auth/authentica-phone-auth';
import { firebaseAuthApi } from '../lib/auth/firebase-auth';
import { useAuth } from '../context/AuthContext';
import {
  getPostAuthRouteForAccountStatus,
  normalizeToE164,
} from '../lib/provider/provider-stylist-auth';

const ACCENT = DesignSystem.colors.primary;

type Step = 'phone' | 'otp';

export default function ProviderSignInScreen() {
  const router = useRouter();
  const { refreshUser, signOut } = useAuth();
  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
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
      await sendAuthenticaOtp(p);
      setOtpSent(true);
      setStep('otp');
    } catch (e: any) {
      Alert.alert('خطأ', e?.message || 'تعذر إرسال الرمز');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    if (!otpSent || !otp.trim()) {
      Alert.alert('تنبيه', 'الرجاء إدخال رمز التحقق');
      return;
    }
    try {
      setLoading(true);
      const { uid } = await verifyAuthenticaOtpAndSignIn(phoneE164(), otp);
      const userRow = await firebaseAuthApi.getUserData(uid);
      if (!userRow) {
        await firebaseAuthApi.signOut();
        setNoBusiness(true);
        setStep('phone');
        setOtp('');
        setOtpSent(false);
        return;
      }
      const loaded = await refreshUser();
      router.replace(getPostAuthRouteForAccountStatus(loaded?.accountStatus));
    } catch (e: any) {
      Alert.alert('خطأ', e?.message || 'رمز غير صحيح');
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
          <BackButton onPress={() => router.back()} iconColor="#333333" />
          <Text style={styles.screenTitle}>تسجيل الدخول</Text>
        </View>

        <View style={styles.content}>
          {noBusiness ? (
            <View style={styles.noticeBox}>
              <Text style={styles.noticeTitle}>لا يوجد نشاط مرتبط بهذا الرقم</Text>
              <Text style={styles.noticeBody}>
                يمكنكِ تسجيل نشاط تجاري جديد، أو المحاولة برقم آخر.
              </Text>
              <TouchableOpacity style={styles.primaryBtn} onPress={goRegister} activeOpacity={0.85}>
                <Text style={styles.primaryBtnText}>تسجيل نشاط جديد</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => {
                  setNoBusiness(false);
                  setPhone('');
                }}
                activeOpacity={0.85}
              >
                <Text style={styles.secondaryBtnText}>رقم آخر</Text>
              </TouchableOpacity>
            </View>
          ) : step === 'phone' ? (
            <>
              <Text style={styles.label}>رقم الجوال</Text>
              <TextInput
                style={styles.input}
                value={phone}
                onChangeText={setPhone}
                placeholder="+9665xxxxxxxx"
                placeholderTextColor="#999"
                keyboardType="phone-pad"
                autoCapitalize="none"
                textAlign="right"
              />
              <Text style={styles.hint}>سيصلك رمز التحقق عبر رسالة نصية (Authentica)</Text>
              <TouchableOpacity
                style={[styles.primaryBtn, loading && styles.btnDisabled]}
                onPress={handleSendCode}
                disabled={loading}
                activeOpacity={0.85}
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
                style={styles.input}
                value={otp}
                onChangeText={setOtp}
                placeholder="أدخلي الرمز"
                placeholderTextColor="#999"
                keyboardType="number-pad"
                textAlign="center"
                maxLength={8}
              />
              <TouchableOpacity
                style={[styles.primaryBtn, loading && styles.btnDisabled]}
                onPress={handleVerify}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryBtnText}>تأكيد والدخول</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.linkBtn}
                onPress={() => {
                  setStep('phone');
                  setOtp('');
                  setOtpSent(false);
                }}
              >
                <Text style={styles.linkText}>تغيير الرقم / إعادة الإرسال</Text>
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
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: { width: 34 },
  screenTitle: {
    flex: 1,
    textAlign: 'center',
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 18,
    color: '#333333',
    marginRight: 34,
  },
  content: { flex: 1, paddingHorizontal: 24, paddingTop: 24 },
  label: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 14,
    color: '#333333',
    textAlign: 'right',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e5e5ef',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 16,
    fontFamily: 'NotoNaskhArabic_400Regular',
    color: '#333333',
    marginBottom: 12,
    backgroundColor: '#fafafa',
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
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  primaryBtnText: {
    color: '#fff',
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 16,
  },
  secondaryBtn: {
    borderWidth: 1.5,
    borderColor: ACCENT,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: ACCENT,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 16,
  },
  btnDisabled: { opacity: 0.7 },
  linkBtn: { alignItems: 'center', paddingVertical: 12 },
  linkText: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 13,
    color: ACCENT,
    textDecorationLine: 'underline',
  },
  noticeBox: { marginTop: 24 },
  noticeTitle: {
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 18,
    color: '#333333',
    textAlign: 'center',
    marginBottom: 10,
  },
  noticeBody: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
});
