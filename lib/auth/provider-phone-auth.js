"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPhoneAuthErrorMessage = getPhoneAuthErrorMessage;
exports.startProviderPhoneSignIn = startProviderPhoneSignIn;
const auth_1 = require("firebase/auth");
const firebase_1 = require("../firebase");
function getPhoneAuthErrorMessage(code) {
    if (!code)
        return 'تعذر إرسال أو التحقق من رمز الهاتف';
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
async function startProviderPhoneSignIn(phoneE164, appVerifier) {
    try {
        return await (0, auth_1.signInWithPhoneNumber)(firebase_1.auth, phoneE164, appVerifier);
    }
    catch (e) {
        const msg = getPhoneAuthErrorMessage(e?.code);
        const err = new Error(msg);
        err.code = e?.code;
        err.originalError = e;
        throw err;
    }
}
