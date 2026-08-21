import React, { useEffect, useRef, useState } from 'react';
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
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import {
  useFonts,
  NotoNaskhArabic_400Regular,
  NotoNaskhArabic_600SemiBold,
  NotoNaskhArabic_700Bold,
} from '@expo-google-fonts/noto-naskh-arabic';
import { Logo } from '../components/ui/Logo';
import { DesignSystem } from '../utils/designSystem';
import {
  sendAuthenticaOtp,
  verifyAuthenticaOtpAndSignIn,
} from '../lib/auth/authentica-phone-auth';
import { firebaseAuthApi } from '../lib/auth/firebase-auth';
import { useAuth } from '../context/AuthContext';
import {
  digitsOnly,
  isValidSaudiMobileE164,
  saudiLocalDigitsToE164,
} from '../lib/auth/normalizePhone';
import {
  finishProviderAuthAttempt,
  safeAuthError,
  startProviderAuthAttempt,
  traceProviderAuthEvent,
} from '../lib/auth/provider-auth-trace';
import {
  findActivatedStylistByPhone,
  submitProviderApplication,
} from '../lib/provider/provider-application';
import { normalizeReferralCodeInput } from '../lib/referral/referralCode';
import { openCustomerApp } from '../lib/config/customerApp';
import {
  ensureProviderUserBridge,
  findStylistForProviderAuth,
  getPostAuthRouteForAccountStatus,
} from '../lib/provider/provider-stylist-auth';

const ACCENT = DesignSystem.colors.primary;
const OTP_RESEND_SECONDS = 60;
const OTP_MIN_LENGTH = 4;
const OTP_MAX_LENGTH = 6;

type Step = 'phone' | 'otp' | 'applicationSent';

export default function ProviderSignInScreen() {
  const router = useRouter();
  const { refreshUser, signOut } = useAuth();
  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  const [step, setStep] = useState<Step>('phone');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [openingCustomerApp, setOpeningCustomerApp] = useState(false);
  const [otpTimer, setOtpTimer] = useState(0);
  const [resendEnabled, setResendEnabled] = useState(false);
  const otpTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const authAttemptIdRef = useRef<string | null>(null);
  const sendInFlightRef = useRef(false);
  const verifyInFlightRef = useRef(false);
  const resendCountRef = useRef(0);

  const phoneE164 = () => saudiLocalDigitsToE164(phoneDigits);

  const clearOtpTimer = () => {
    if (otpTimerRef.current) {
      clearInterval(otpTimerRef.current);
      otpTimerRef.current = null;
    }
  };

  const startOtpTimer = () => {
    clearOtpTimer();
    setOtpTimer(OTP_RESEND_SECONDS);
    setResendEnabled(false);
    otpTimerRef.current = setInterval(() => {
      setOtpTimer((prev) => {
        if (prev <= 1) {
          clearOtpTimer();
          setResendEnabled(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  useEffect(() => () => clearOtpTimer(), []);

  const requestProviderOtp = async (phone: string, attemptId: string) => {
    await sendAuthenticaOtp(phone, attemptId);
  };

  const handleContinue = async () => {
    if (sendInFlightRef.current) {
      traceProviderAuthEvent('OTP_SEND_DUPLICATE_SUPPRESSED', {});
      return;
    }

    const p = phoneE164();
    if (!isValidSaudiMobileE164(p)) {
      const attemptId = startProviderAuthAttempt('otp_login');
      traceProviderAuthEvent(
        'PHONE_INPUT_REJECTED',
        { inputLength: digitsOnly(phoneDigits).length, reason: 'invalid_saudi_mobile' },
        attemptId
      );
      finishProviderAuthAttempt('AUTH_ATTEMPT_ABANDONED', { reason: 'invalid_phone' });
      Alert.alert('تنبيه', 'الرجاء إدخال رقم جوال سعودي صحيح');
      return;
    }

    const attemptId = startProviderAuthAttempt('otp_login');
    authAttemptIdRef.current = attemptId;
    resendCountRef.current = 0;
    traceProviderAuthEvent(
      'PHONE_INPUT_ACCEPTED',
      { inputLength: digitsOnly(phoneDigits).length },
      attemptId
    );
    traceProviderAuthEvent('PHONE_NORMALIZED', { phone: p }, attemptId);

    try {
      sendInFlightRef.current = true;
      setLoading(true);
      traceProviderAuthEvent('PROVIDER_LOOKUP_STARTED', { phone: p }, attemptId);
      const stylist = await findActivatedStylistByPhone(p);
      if (stylist) {
        traceProviderAuthEvent(
          'PROVIDER_LOOKUP_SUCCEEDED',
          { stylistId: stylist.stylistId },
          attemptId
        );
        await requestProviderOtp(p, attemptId);
        setOtp('');
        setStep('otp');
        startOtpTimer();
        traceProviderAuthEvent('OTP_VERIFICATION_SCREEN_READY', {}, attemptId);
        return;
      }

      traceProviderAuthEvent('PROVIDER_LOOKUP_NOT_FOUND', { phone: p }, attemptId);
      traceProviderAuthEvent('PROVIDER_APPLICATION_SUBMIT_STARTED', {}, attemptId);
      const result = await submitProviderApplication(p, {
        referralCode: referralCode.trim() || null,
      });
      traceProviderAuthEvent('PROVIDER_APPLICATION_SUBMIT_SUCCEEDED', { result }, attemptId);
      setStep('applicationSent');
      finishProviderAuthAttempt('AUTH_ATTEMPT_ABANDONED', { reason: 'provider_not_registered' });
      if (result === 'already_pending') {
        return;
      }
    } catch (e: any) {
      traceProviderAuthEvent('OTP_ENTRY_FLOW_FAILED', safeAuthError(e), attemptId);
      if (e?.message === 'INVALID_PHONE') {
        Alert.alert('تنبيه', 'الرجاء إدخال رقم جوال سعودي صحيح');
      } else if (e?.message === 'INVALID_REFERRAL_CODE') {
        Alert.alert('كود غير صحيح', 'تأكدي من كود الدعوة أو اتركيه فارغاً');
      } else {
        Alert.alert('خطأ', e?.message || 'تعذر إرسال الطلب. حاولي مرة أخرى.');
      }
    } finally {
      sendInFlightRef.current = false;
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    const attemptId = authAttemptIdRef.current;
    if (!resendEnabled || loading || sendInFlightRef.current || !attemptId) {
      traceProviderAuthEvent(
        'OTP_RESEND_SUPPRESSED',
        {
          reason: !attemptId
            ? 'missing_attempt'
            : !resendEnabled
              ? 'cooldown'
              : 'request_in_flight',
        },
        attemptId
      );
      return;
    }

    const p = phoneE164();
    if (!isValidSaudiMobileE164(p)) {
      Alert.alert('تنبيه', 'الرجاء إدخال رقم جوال سعودي صحيح');
      return;
    }

    try {
      sendInFlightRef.current = true;
      setLoading(true);
      setOtp('');
      resendCountRef.current += 1;
      traceProviderAuthEvent(
        'OTP_RESEND_STARTED',
        { resendCount: resendCountRef.current },
        attemptId
      );
      await requestProviderOtp(p, attemptId);
      startOtpTimer();
      traceProviderAuthEvent(
        'OTP_RESEND_ACCEPTED',
        { resendCount: resendCountRef.current },
        attemptId
      );
      Alert.alert('تم', 'أُعيد إرسال رمز التحقق. قد يستغرق وصول الرسالة دقيقة.');
    } catch (e: any) {
      traceProviderAuthEvent('OTP_RESEND_FAILED', safeAuthError(e), attemptId);
      Alert.alert('خطأ', e?.message || 'تعذر إعادة إرسال الرمز');
    } finally {
      sendInFlightRef.current = false;
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    const attemptId = authAttemptIdRef.current;
    if (verifyInFlightRef.current) {
      traceProviderAuthEvent('OTP_VERIFY_DUPLICATE_SUPPRESSED', {}, attemptId);
      return;
    }

    const code = otp.trim();
    if (code.length < OTP_MIN_LENGTH) {
      traceProviderAuthEvent(
        'OTP_INPUT_REJECTED',
        { inputLength: code.length, reason: 'too_short' },
        attemptId
      );
      Alert.alert('تنبيه', 'الرجاء إدخال رمز التحقق');
      return;
    }

    const p = phoneE164();
    if (!isValidSaudiMobileE164(p)) {
      Alert.alert('تنبيه', 'الرجاء إدخال رقم جوال سعودي صحيح');
      return;
    }

    try {
      verifyInFlightRef.current = true;
      setLoading(true);
      traceProviderAuthEvent('OTP_VERIFY_STARTED', { inputLength: code.length }, attemptId);
      const { uid, phone } = await verifyAuthenticaOtpAndSignIn(p, code, attemptId || undefined);
      if (!uid) {
        throw new Error('لم يتم تسجيل الدخول');
      }

      traceProviderAuthEvent(
        'PROVIDER_IDENTITY_MAPPING_STARTED',
        { uid, phone: phone || p },
        attemptId
      );
      const resolved = await findStylistForProviderAuth(uid, phone || p);
      if (resolved) {
        traceProviderAuthEvent(
          'PROVIDER_IDENTITY_MAPPING_SUCCEEDED',
          {
            uid,
            stylistId: resolved.stylistId,
            accountStatus: resolved.accountStatus || 'missing',
          },
          attemptId
        );
        traceProviderAuthEvent('PROVIDER_USER_BRIDGE_WRITE_STARTED', { uid }, attemptId);
        await ensureProviderUserBridge(uid, resolved, phone || p);
        traceProviderAuthEvent('PROVIDER_USER_BRIDGE_WRITE_SUCCEEDED', { uid }, attemptId);
      } else {
        traceProviderAuthEvent('PROVIDER_IDENTITY_MAPPING_FAILED', { uid }, attemptId);
      }

      traceProviderAuthEvent('PROVIDER_SESSION_USER_READ_STARTED', { uid }, attemptId);
      const userRow = await firebaseAuthApi.getUserData(uid);
      if (!userRow) {
        traceProviderAuthEvent('PROVIDER_SESSION_USER_MISSING', { uid }, attemptId);
        setOtp('');
        setStep('applicationSent');
        return;
      }
      traceProviderAuthEvent(
        'PROVIDER_SESSION_USER_LOADED',
        {
          uid,
          stylistId: userRow.stylistId || 'missing',
          accountStatus: userRow.accountStatus || 'missing',
        },
        attemptId
      );
      const loaded = await refreshUser();
      traceProviderAuthEvent(
        'AUTH_CONTEXT_REFRESH_COMPLETED',
        { uid, hasUser: !!loaded },
        attemptId
      );
      traceProviderAuthEvent(
        'AUTH_NAVIGATION_STARTED',
        { route: getPostAuthRouteForAccountStatus(loaded?.accountStatus) },
        attemptId
      );
      router.replace(getPostAuthRouteForAccountStatus(loaded?.accountStatus));
    } catch (e: any) {
      traceProviderAuthEvent('OTP_LOGIN_FAILED', safeAuthError(e), attemptId);
      Alert.alert('خطأ', e?.message || 'رمز غير صحيح');
    } finally {
      verifyInFlightRef.current = false;
      setLoading(false);
    }
  };

  const handleOpenCustomerApp = async () => {
    if (openingCustomerApp) return;
    setOpeningCustomerApp(true);
    try {
      await openCustomerApp();
    } catch {
      Alert.alert('تنبيه', 'تعذر فتح تطبيق العميلات. حاولي مرة أخرى لاحقاً.');
    } finally {
      setOpeningCustomerApp(false);
    }
  };

  const resetToPhone = async () => {
    traceProviderAuthEvent('OTP_FLOW_RESET_STARTED', {}, authAttemptIdRef.current);
    try {
      await signOut();
    } catch (e) {
      traceProviderAuthEvent('OTP_FLOW_RESET_SIGN_OUT_FAILED', safeAuthError(e), authAttemptIdRef.current);
    }
    finishProviderAuthAttempt('AUTH_ATTEMPT_ABANDONED', { reason: 'phone_changed' });
    authAttemptIdRef.current = null;
    clearOtpTimer();
    setStep('phone');
    setOtp('');
    setPhoneDigits('');
    setReferralCode('');
    setOtpTimer(0);
    setResendEnabled(false);
  };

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
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {step === 'applicationSent' ? (
            <View style={styles.successCard}>
              <View style={styles.successIconWrap}>
                <Ionicons name="checkmark-circle" size={64} color={ACCENT} />
              </View>
              <Text style={styles.successTitle}>تم استلام طلبك</Text>
              <Text style={styles.successBody}>
                سيتم التواصل معك قريباً لإكمال التسجيل وتفعيل حسابك.
              </Text>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => router.replace('/welcome')}
                activeOpacity={0.85}
              >
                <Text style={styles.primaryBtnText}>العودة للرئيسية</Text>
              </TouchableOpacity>
            </View>
          ) : step === 'otp' ? (
            <View style={styles.otpBlock}>
              <View style={styles.otpHero}>
                <Logo size={72} finish="flat" />
                <Text style={styles.otpHeading}>رمز التحقق</Text>
                <Text style={styles.otpHint}>أدخلي الرمز المرسل إلى</Text>
                <Text style={styles.otpPhone}>
                  {'\u200E'}
                  {phoneE164().replace('+966', '0')}
                </Text>
              </View>

              <TextInput
                style={styles.otpInput}
                value={otp}
                onChangeText={(text) => setOtp(digitsOnly(text).slice(0, OTP_MAX_LENGTH))}
                placeholder="••••"
                placeholderTextColor="#999"
                keyboardType="number-pad"
                textAlign="center"
                maxLength={OTP_MAX_LENGTH}
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
              />

              <TouchableOpacity
                style={[styles.primaryBtn, loading && styles.disabled]}
                onPress={handleVerify}
                disabled={loading || otp.trim().length < OTP_MIN_LENGTH}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryBtnText}>تأكيد والدخول</Text>
                )}
              </TouchableOpacity>

              <View style={styles.otpActions}>
                <TouchableOpacity
                  style={styles.linkBtn}
                  onPress={resetToPhone}
                  activeOpacity={0.85}
                >
                  <Text style={styles.linkText}>تغيير الرقم</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.linkBtn}
                  onPress={handleResendOtp}
                  disabled={loading || !resendEnabled}
                  activeOpacity={0.85}
                >
                  <Text
                    style={[
                      styles.linkText,
                      (!resendEnabled || loading) && styles.linkTextMuted,
                    ]}
                  >
                    {resendEnabled
                      ? 'إعادة إرسال الرمز'
                      : `إعادة الإرسال خلال ${otpTimer} ث`}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <>
              <View style={styles.hero}>
                <Logo size={96} finish="flat" />
                <Text style={styles.registerHeading}>تسجيل خبيرات التجميل</Text>
              </View>

              <Text style={styles.label}>رقم الجوال</Text>
              <View style={styles.phoneInputContainer}>
                <View style={styles.countryCodeSection}>
                  <Text style={styles.flagEmoji}>🇸🇦</Text>
                  <Text style={styles.countryCodeLtr}>{'\u200E'}+966</Text>
                </View>
                <View style={styles.phoneDivider} />
                <View style={styles.phoneNumberSection}>
                  <TextInput
                    style={styles.phoneInputLtr}
                    value={phoneDigits}
                    onChangeText={(text) => {
                      const digits = digitsOnly(text);
                      if (digits.startsWith('05')) {
                        setPhoneDigits(digits.slice(0, 10));
                        return;
                      }
                      setPhoneDigits(digits.slice(0, 9));
                    }}
                    placeholder=""
                    placeholderTextColor="transparent"
                    keyboardType="number-pad"
                    textAlign="left"
                    maxLength={10}
                    autoComplete="tel"
                    textContentType="telephoneNumber"
                  />
                </View>
              </View>

              <Text style={styles.label}>كود الدعوة (اختياري)</Text>
              <TextInput
                style={styles.referralInput}
                value={referralCode}
                onChangeText={(text) => setReferralCode(normalizeReferralCodeInput(text))}
                placeholder=""
                placeholderTextColor="#999"
                autoCapitalize="characters"
                autoCorrect={false}
                textAlign="center"
                maxLength={20}
              />

              <TouchableOpacity
                style={[styles.primaryBtn, loading && styles.disabled]}
                onPress={handleContinue}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryBtnText}>متابعة</Text>
                )}
              </TouchableOpacity>
            </>
          )}

          {step === 'phone' ? (
            <View style={styles.customerNote}>
              <View style={styles.customerNoteRow}>
                <Text style={styles.customerNoteText}>إذا كنتِ تريدين التسجيل كعميلة،</Text>
                <TouchableOpacity onPress={handleOpenCustomerApp} activeOpacity={0.85}>
                  <Text style={[styles.customerNoteText, styles.customerLink]}>اضغطي هنا</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  flex: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 28,
    paddingTop: 24,
    paddingBottom: 32,
  },
  hero: {
    alignItems: 'center',
    marginBottom: 28,
    marginTop: 8,
  },
  registerHeading: {
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 20,
    textAlign: 'center',
    marginTop: 20,
    lineHeight: 32,
    color: '#241b49',
  },
  label: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 14,
    color: '#6b5a84',
    marginBottom: 10,
    // تحت forceRTL + swapLeftAndRightInRTL: left = يمين الشاشة
    textAlign: 'left',
    writingDirection: 'rtl',
    alignSelf: 'stretch',
    width: '100%',
  },
  phoneInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    direction: 'ltr',
    backgroundColor: '#f5f5f5',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    overflow: 'hidden',
    marginBottom: 24,
  },
  countryCodeSection: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 15,
    gap: 6,
  },
  flagEmoji: {
    fontSize: 18,
  },
  countryCodeLtr: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333333',
    letterSpacing: 0.3,
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  phoneDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
    marginVertical: 10,
  },
  phoneNumberSection: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 15 : 13,
  },
  phoneInputLtr: {
    flex: 1,
    fontSize: 17,
    color: '#1f1f1f',
    letterSpacing: 1.2,
    padding: 0,
    margin: 0,
    fontVariant: ['tabular-nums'],
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  referralInput: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 18,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    color: '#333333',
    marginBottom: 24,
    backgroundColor: '#f5f5f5',
    letterSpacing: 2,
    writingDirection: 'ltr',
  },
  primaryBtn: {
    backgroundColor: ACCENT,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 14,
  },
  primaryBtnText: {
    color: '#fff',
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 17,
    lineHeight: 24,
  },
  disabled: { opacity: 0.6 },
  otpBlock: {
    paddingTop: 12,
  },
  otpHero: {
    alignItems: 'center',
    marginBottom: 28,
  },
  otpHeading: {
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 22,
    textAlign: 'center',
    marginTop: 18,
    marginBottom: 10,
    lineHeight: 34,
    color: '#241b49',
  },
  otpHint: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
    color: '#6b5a84',
  },
  otpPhone: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 17,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 26,
    color: '#241b49',
    letterSpacing: 0.8,
    writingDirection: 'ltr',
  },
  otpInput: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 18,
    fontSize: 28,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    color: '#1f1f1f',
    marginBottom: 20,
    backgroundColor: '#f5f5f5',
    letterSpacing: 10,
    writingDirection: 'ltr',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  otpActions: {
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  linkBtn: { alignItems: 'center', paddingVertical: 10 },
  linkText: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    textDecorationLine: 'underline',
    lineHeight: 22,
    color: ACCENT,
  },
  linkTextMuted: {
    textDecorationLine: 'none',
    color: '#999',
  },
  successCard: {
    alignItems: 'center',
    paddingTop: 32,
    paddingHorizontal: 8,
  },
  successIconWrap: { marginBottom: 20 },
  successTitle: {
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 22,
    textAlign: 'center',
    marginBottom: 12,
    lineHeight: 32,
    color: '#241b49',
  },
  successBody: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 26,
    marginBottom: 32,
    color: '#666',
  },
  customerNote: {
    marginTop: 'auto',
    paddingTop: 32,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#e5e5ef',
  },
  customerNoteRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  customerNoteText: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    lineHeight: 24,
    color: '#666',
  },
  customerLink: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    textDecorationLine: 'underline',
    color: ACCENT,
  },
});
