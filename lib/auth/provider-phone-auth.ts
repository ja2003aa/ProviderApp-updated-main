import type { ApplicationVerifier, ConfirmationResult } from 'firebase/auth';
import { signInWithPhoneNumber } from 'firebase/auth';
import { auth } from '../firebase';

export function getPhoneAuthErrorMessage(code: string | undefined): string {
  if (!code) return 'تعذر إرسال أو التحقق من رمز الهاتف';
  switch (code) {
    case 'auth/argument-error':
      return 'إعداد التحقق من الجوال غير مكتمل. أعدي تشغيل التطبيق بعد التحديث، أو راجعي إعدادات Phone في Firebase.';
    case 'auth/invalid-phone-number':
      return 'رقم الجوال غير صالح. استخدمي صيغة دولية مثل +9665xxxxxxxx';
    case 'auth/missing-phone-number':
      return 'الرجاء إدخال رقم الجوال';
    case 'auth/quota-exceeded':
      return 'تم تجاوز حد الإرسال. حاولي لاحقاً';
    case 'auth/user-disabled':
      return 'هذا الحساب معطل';
    case 'auth/operation-not-allowed':
      return 'تسجيل الدخول برقم الجوال غير مفعّل في المشروع';
    case 'auth/captcha-check-failed':
    case 'auth/invalid-app-credential':
      return 'فشل التحقق الأمني. جرّبي مرة أخرى';
    case 'auth/invalid-verification-code':
      return 'رمز التحقق غير صحيح';
    case 'auth/code-expired':
      return 'انتهت صلاحية الرمز. اطلبي رمزاً جديداً';
    case 'auth/session-expired':
      return 'انتهت الجلسة. اطلبي رمزاً جديداً';
    default:
      return `حدث خطأ في رقم الجوال (${code})`;
  }
}

/**
 * Firebase Phone Auth on React Native requires an {@link ApplicationVerifier}
 * (e.g. `expo-firebase-recaptcha` modal ref). Test numbers in the console still use this path.
 */
export async function startProviderPhoneSignIn(
  phoneE164: string,
  appVerifier: ApplicationVerifier
): Promise<ConfirmationResult> {
  try {
    return await signInWithPhoneNumber(auth, phoneE164, appVerifier);
  } catch (e: any) {
    const msg = getPhoneAuthErrorMessage(e?.code);
    const err = new Error(msg);
    (err as any).code = e?.code;
    (err as any).originalError = e;
    throw err;
  }
}
