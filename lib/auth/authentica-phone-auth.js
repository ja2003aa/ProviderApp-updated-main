"use strict";
/**
 * Client helpers: Authentica OTP via Cloud Functions → Firebase custom token.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendAuthenticaOtp = sendAuthenticaOtp;
exports.verifyAuthenticaOtpAndSignIn = verifyAuthenticaOtpAndSignIn;
const auth_1 = require("firebase/auth");
const firebase_1 = require("../firebase");
function mapCallableError(e) {
    const code = e?.code;
    const message = e?.message?.replace(/^Firebase:\s*/i, '').replace(/\s*\(.*\)\s*$/, '').trim() ||
        e?.details ||
        'تعذر إكمال التحقق من الجوال';
    if (code === 'functions/invalid-argument' ||
        /رمز التحقق غير صحيح|Invalid|otp/i.test(String(e?.message || ''))) {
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
async function sendAuthenticaOtp(phoneE164) {
    try {
        const fn = (0, firebase_1.httpsCallable)(firebase_1.functions, 'sendProviderOtp');
        const res = await fn({ phone: phoneE164 });
        return res.data;
    }
    catch (e) {
        throw mapCallableError(e);
    }
}
/**
 * Verify OTP with Authentica, then sign into Firebase with the returned custom token.
 */
async function verifyAuthenticaOtpAndSignIn(phoneE164, otp) {
    try {
        const fn = (0, firebase_1.httpsCallable)(firebase_1.functions, 'verifyProviderOtp');
        const res = await fn({ phone: phoneE164, otp: otp.trim() });
        const data = res.data;
        if (!data?.customToken) {
            throw new Error('تعذر إكمال تسجيل الدخول');
        }
        const cred = await (0, auth_1.signInWithCustomToken)(firebase_1.auth, data.customToken);
        return { uid: cred.user.uid, phone: data.phone || phoneE164 };
    }
    catch (e) {
        if (e?.message && !e?.code?.startsWith?.('functions/')) {
            throw e;
        }
        throw mapCallableError(e);
    }
}
