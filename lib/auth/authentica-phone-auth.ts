/**
 * Client helpers: Authentica OTP via Cloud Functions → Firebase custom token.
 */

import { signInWithCustomToken } from 'firebase/auth';
import { auth, functions, httpsCallable } from '../firebase';
import {
  safeAuthError,
  traceProviderAuthEvent,
} from './provider-auth-trace';

// Canonical OTP callables live in my-app/functions (codebase "default").
const SEND_OTP_FN = 'sendUserOtp';
const VERIFY_OTP_FN = 'verifyUserOtp';

export type SendUserOtpResult = {
  success: boolean;
  phone: string;
};

export type VerifyUserOtpResult = {
  success: boolean;
  customToken: string;
  uid: string;
  phone: string;
};

/** @deprecated Use SendUserOtpResult */
export type SendProviderOtpResult = SendUserOtpResult;

/** @deprecated Use VerifyUserOtpResult */
export type VerifyProviderOtpResult = VerifyUserOtpResult;

function mapCallableError(e: any, context: 'send' | 'verify' = 'verify'): Error {
  const code = e?.code as string | undefined;
  const rawMessage = String(e?.message || '');
  const message =
    rawMessage.replace(/^Firebase:\s*/i, '').replace(/\s*\(.*\)\s*$/, '').trim() ||
    e?.details ||
    'تعذر إكمال التحقق من الجوال';

  // Cloud Run IAM / unauthenticated often surfaces as permission-denied — not a wrong OTP.
  if (
    code === 'functions/permission-denied' &&
    (/not authenticated|Authorization|unauthenticated|Missing or invalid/i.test(rawMessage) ||
      context === 'send')
  ) {
    return new Error(
      context === 'send'
        ? 'تعذر إرسال رمز التحقق. حاولي مرة أخرى بعد قليل.'
        : 'تعذر إكمال التحقق. حاولي مرة أخرى.'
    );
  }

  if (
    code === 'functions/permission-denied' ||
    /رمز التحقق غير صحيح|Invalid code|Invalid otp/i.test(rawMessage)
  ) {
    return new Error('رمز التحقق غير صحيح');
  }
  if (code === 'functions/invalid-argument') {
    if (context === 'verify' && /otp|رمز/i.test(rawMessage)) {
      return new Error('رمز التحقق غير صحيح');
    }
    return new Error('رقم الجوال غير صالح');
  }
  if (code === 'functions/not-found') {
    return new Error('دالة التحقق غير منشورة. أعد نشر sendUserOtp و verifyUserOtp من تطبيق العميلات.');
  }
  if (code === 'functions/failed-precondition') {
    if (message && !/Authentica|not configured|غير مهيأ/i.test(message)) {
      return new Error(message);
    }
    return new Error('إعداد التحقق غير مكتمل على الخادم. تواصلي مع الدعم.');
  }
  if (code === 'functions/unavailable' || code === 'functions/internal') {
    if (!message || /^internal$/i.test(message)) {
      return new Error(
        context === 'send'
          ? 'تعذر إرسال رمز التحقق من الخادم. جرّبي لاحقاً.'
          : 'تعذر إكمال التحقق من الخادم. اطلبي رمزاً جديداً وحاولي مرة أخرى.'
      );
    }
    return new Error(message);
  }
  if (!message || /^internal$/i.test(message)) {
    return new Error('تعذر إكمال التحقق من الجوال. حاولي مرة أخرى.');
  }
  return new Error(message);
}

/**
 * Ask Authentica (via Cloud Function) to SMS an OTP to the phone.
 */
export async function sendAuthenticaOtp(
  phoneE164: string,
  attemptId?: string
): Promise<SendUserOtpResult> {
  try {
    traceProviderAuthEvent('OTP_SEND_CALLABLE_STARTED', { phone: phoneE164 }, attemptId);
    const fn = httpsCallable(functions, SEND_OTP_FN);
    const res = await fn({ phone: phoneE164, app: 'provider', attemptId });
    const data = res.data as SendUserOtpResult;
    traceProviderAuthEvent('OTP_SEND_CALLABLE_ACCEPTED', { success: data?.success === true }, attemptId);
    return data;
  } catch (e: any) {
    traceProviderAuthEvent('OTP_SEND_CALLABLE_FAILED', safeAuthError(e), attemptId);
    throw mapCallableError(e, 'send');
  }
}

/**
 * Verify OTP with Authentica, then sign into Firebase with the returned custom token.
 */
export async function verifyAuthenticaOtpAndSignIn(
  phoneE164: string,
  otp: string,
  attemptId?: string
): Promise<{ uid: string; phone: string }> {
  try {
    traceProviderAuthEvent('OTP_VERIFY_CALLABLE_STARTED', { phone: phoneE164 }, attemptId);
    const fn = httpsCallable(functions, VERIFY_OTP_FN);
    const res = await fn({ phone: phoneE164, otp: otp.trim(), app: 'provider', attemptId });
    const data = res.data as VerifyUserOtpResult;
    if (!data?.customToken) {
      traceProviderAuthEvent('OTP_VERIFY_RESPONSE_MISSING_SESSION', {}, attemptId);
      throw new Error('تعذر إكمال تسجيل الدخول');
    }
    traceProviderAuthEvent('OTP_VERIFY_CALLABLE_ACCEPTED', { uid: data.uid }, attemptId);
    traceProviderAuthEvent('FIREBASE_CUSTOM_TOKEN_SIGN_IN_STARTED', {}, attemptId);
    const cred = await signInWithCustomToken(auth, data.customToken);
    traceProviderAuthEvent(
      'FIREBASE_AUTH_SESSION_CREATED',
      { uid: cred.user.uid, phone: data.phone || phoneE164 },
      attemptId
    );
    return { uid: cred.user.uid, phone: data.phone || phoneE164 };
  } catch (e: any) {
    traceProviderAuthEvent('OTP_VERIFY_OR_SIGN_IN_FAILED', safeAuthError(e), attemptId);
    if (e?.message && !e?.code?.startsWith?.('functions/')) {
      throw e;
    }
    throw mapCallableError(e, 'verify');
  }
}
