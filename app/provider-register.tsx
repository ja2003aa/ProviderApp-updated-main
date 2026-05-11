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
  ScrollView,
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
import { auth } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { usePhoneRecaptchaRef } from '../context/PhoneRecaptchaContext';
import {
  createStylistForNewRegistration,
  getPostAuthRouteForAccountStatus,
  normalizeToE164,
} from '../lib/provider/provider-stylist-auth';

const ACCENT = DesignSystem.colors.primary;

type Step = 'phone' | 'otp' | 'form';

export default function ProviderRegisterScreen() {
  const router = useRouter();
  const { refreshUser, setProviderRegistrationInProgress } = useAuth();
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

  const [ownerName, setOwnerName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [city, setCity] = useState('');

  const phoneE164 = () => normalizeToE164(phone);

  const handleSendCode = async () => {
    const p = phoneE164();
    if (!p.startsWith('+') || p.length < 10) {
      Alert.alert('تنبيه', 'الرجاء إدخال رقم بصيغة دولية، مثال: +9665xxxxxxxx');
      return;
    }
    try {
      setLoading(true);
      setProviderRegistrationInProgress(true);
      const verifier = recaptchaRef.current;
      if (!verifier) {
        throw new Error('RECAPTCHA_NOT_READY');
      }
      const c = await startProviderPhoneSignIn(p, verifier);
      setConfirmation(c);
      setStep('otp');
    } catch (e: any) {
      setProviderRegistrationInProgress(false);
      const msg =
        e?.message === 'RECAPTCHA_NOT_READY'
          ? 'جاري تهيئة التحقق. حاولي مرة أخرى بعد لحظة.'
          : e?.message || 'تعذر إرسال الرمز';
      Alert.alert('خطأ', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!confirmation || !otp.trim()) {
      Alert.alert('تنبيه', 'الرجاء إدخال رمز التحقق');
      return;
    }
    try {
      setLoading(true);
      setProviderRegistrationInProgress(true);
      await confirmation.confirm(otp.trim());
      setStep('form');
    } catch (e: any) {
      setProviderRegistrationInProgress(false);
      Alert.alert('خطأ', e?.message || 'رمز غير صحيح');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitBusiness = async () => {
    if (!ownerName.trim() || !businessName.trim() || !businessType.trim() || !city.trim()) {
      Alert.alert('تنبيه', 'الرجاء تعبئة جميع الحقول');
      return;
    }
    const uid = auth.currentUser?.uid;
    if (!uid) {
      Alert.alert('خطأ', 'انتهت الجلسة. أدخلي رقم الجوال من جديد.');
      setStep('phone');
      setProviderRegistrationInProgress(false);
      return;
    }
    try {
      setLoading(true);
      await createStylistForNewRegistration(
        uid,
        {
          ownerName: ownerName.trim(),
          businessName: businessName.trim(),
          businessType: businessType.trim(),
          city: city.trim(),
        },
        phoneE164()
      );
      setProviderRegistrationInProgress(false);
      const loaded = await refreshUser();
      router.replace(getPostAuthRouteForAccountStatus(loaded?.accountStatus));
    } catch (e: any) {
      if (e?.message === 'BUSINESS_ALREADY_EXISTS') {
        Alert.alert('تنبيه', 'يوجد بالفعل نشاط مسجل لهذا الحساب.');
      } else {
        Alert.alert('خطأ', e?.message || 'تعذر إنشاء النشاط');
      }
    } finally {
      setLoading(false);
    }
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
          <TouchableOpacity
            onPress={() => {
              setProviderRegistrationInProgress(false);
              router.back();
            }}
            style={styles.backBtn}
          >
            <Ionicons name="chevron-forward" size={24} color="#241b49" />
          </TouchableOpacity>
          <Text style={styles.screenTitle}>تسجيل نشاط جديد</Text>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {step === 'phone' && (
            <>
              <Text style={styles.label}>رقم الجوال (دولي)</Text>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                style={styles.input}
                placeholder="+9665xxxxxxxx"
                keyboardType="phone-pad"
                textAlign="right"
              />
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
          )}

          {step === 'otp' && (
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
                onPress={handleVerifyOtp}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryBtnText}>تأكيد الرمز</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setStep('phone');
                  setOtp('');
                  setConfirmation(null);
                }}
                style={styles.linkBtn}
              >
                <Text style={styles.linkText}>تغيير الرقم</Text>
              </TouchableOpacity>
            </>
          )}

          {step === 'form' && (
            <>
              <Text style={styles.sectionTitle}>بيانات النشاط</Text>
              <Text style={styles.label}>اسم المالك</Text>
              <TextInput
                value={ownerName}
                onChangeText={setOwnerName}
                style={styles.input}
                placeholder=""
                textAlign="right"
              />
              <Text style={styles.label}>اسم النشاط</Text>
              <TextInput
                value={businessName}
                onChangeText={setBusinessName}
                style={styles.input}
                placeholder=""
                textAlign="right"
              />
              <Text style={styles.label}>نوع النشاط</Text>
              <TextInput
                value={businessType}
                onChangeText={setBusinessType}
                style={styles.input}
                placeholder="مثال: صالون، تجميل منزلي"
                textAlign="right"
              />
              <Text style={styles.label}>المدينة</Text>
              <TextInput
                value={city}
                onChangeText={setCity}
                style={styles.input}
                placeholder=""
                textAlign="right"
              />
              <TouchableOpacity
                style={[styles.primaryBtn, loading && styles.disabled]}
                onPress={handleSubmitBusiness}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryBtnText}>إنشاء النشاط</Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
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
  scroll: { paddingHorizontal: 24, paddingBottom: 32, paddingTop: 8 },
  sectionTitle: {
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 18,
    color: '#241b49',
    marginBottom: 16,
    textAlign: 'right',
  },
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
    padding: 14,
    fontSize: 16,
    fontFamily: 'NotoNaskhArabic_400Regular',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    marginBottom: 14,
    color: '#241b49',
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
  linkBtn: { marginTop: 16, alignSelf: 'center' },
  linkText: { fontFamily: 'NotoNaskhArabic_400Regular', color: ACCENT, fontSize: 15 },
});
