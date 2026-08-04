/**
 * Client helpers: Authentica OTP via Cloud Functions → Firebase custom token.
 */

import { signInWithCustomToken } from 'firebase/auth';
import { auth, functions, httpsCallable } from '../firebase';

export type SendProviderOtpResult = {
  success: boolean;
  phone: string;
};

export type VerifyProviderOtpResult = {
  success: boolean;
  customToken: string;
  uid: string;
  phone: string;
};

function mapCallableError(e: any): Error {
  const code = e?.code as string | undefined;
  const message =
    e?.message?.replace(/^Firebase:\s*/i, '').replace(/\s*\(.*\)\s*$/, '').trim() ||
    e?.details ||
    'تعذر إكمال التحقق من الجوال';

  if (
    code === 'functions/invalid-argument' ||
    /رمز التحقق غير صحيح|Invalid|otp/i.test(String(e?.message || ''))
  ) {
    return new Error('رمز التحقق غير صحيح');
  }
  if (code === 'functions/failed-precondition') {
    return new Error('إعداد التحقق غير مكتمل على الخادم. تواصلي مع الدعم.');
  }
  if (code === 'functions/unavailable' || code === 'functions/internal') {
    return new Error(message || 'تعذر إرسال أو التحقق من الرمز. حاولي لاحقاً');
  }
  return new Error(message);
}

/**
 * Ask Authentica (via Cloud Function) to SMS an OTP to the phone.
 */
export async function sendAuthenticaOtp(phoneE164: string): Promise<SendProviderOtpResult> {
  try {
    const fn = httpsCallable(functions, 'sendProviderOtp');
    const res = await fn({ phone: phoneE164 });
    return res.data as SendProviderOtpResult;
  } catch (e: any) {
    throw mapCallableError(e);
  }
}

/**
 * Verify OTP with Authentica, then sign into Firebase with the returned custom token.
 */
export async function verifyAuthenticaOtpAndSignIn(
  phoneE164: string,
  otp: string
): Promise<{ uid: string; phone: string }> {
  try {
    const fn = httpsCallable(functions, 'verifyProviderOtp');
    const res = await fn({ phone: phoneE164, otp: otp.trim() });
    const data = res.data as VerifyProviderOtpResult;
    if (!data?.customToken) {
      throw new Error('تعذر إكمال تسجيل الدخول');
    }
    const cred = await signInWithCustomToken(auth, data.customToken);
    return { uid: cred.user.uid, phone: data.phone || phoneE164 };
  } catch (e: any) {
    if (e?.message && !e?.code?.startsWith?.('functions/')) {
      throw e;
    }
    throw mapCallableError(e);
  }
}
