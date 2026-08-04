"use strict";
/**
 * Authentica OTP → Firebase custom token
 *
 * Unauthenticated callables (user is not signed in yet).
 * API key must live in Functions env/secrets — never in the mobile app.
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifyProviderOtp = exports.sendProviderOtp = void 0;
const functions = __importStar(require("firebase-functions/v1"));
const admin = __importStar(require("firebase-admin"));
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
/** Load functions/.env into process.env when present (local + deployed source). */
function loadLocalEnvFile() {
    try {
        const envPath = path.join(__dirname, '..', '.env');
        if (!fs.existsSync(envPath))
            return;
        const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith('#'))
                continue;
            const eq = trimmed.indexOf('=');
            if (eq <= 0)
                continue;
            const key = trimmed.slice(0, eq).trim();
            const value = trimmed.slice(eq + 1).trim();
            if (key && process.env[key] === undefined) {
                process.env[key] = value;
            }
        }
    }
    catch {
        // ignore
    }
}
loadLocalEnvFile();
const AUTHENTICA_BASE = 'https://api.authentica.sa/api/v2';
function getAuthenticaConfig() {
    const apiKey = process.env.AUTHENTICA_API_KEY ||
        (functions.config().authentica && functions.config().authentica.key) ||
        '';
    const templateId = Number(process.env.AUTHENTICA_TEMPLATE_ID ||
        (functions.config().authentica && functions.config().authentica.template_id) ||
        8);
    const method = (process.env.AUTHENTICA_METHOD ||
        (functions.config().authentica && functions.config().authentica.method) ||
        'sms').toLowerCase();
    if (!apiKey) {
        throw new functions.https.HttpsError('failed-precondition', 'Authentica API key is not configured on the server');
    }
    return { apiKey, templateId, method: method };
}
function normalizePhone(raw) {
    if (typeof raw !== 'string') {
        throw new functions.https.HttpsError('invalid-argument', 'phone is required');
    }
    let phone = raw.trim().replace(/\s/g, '');
    if (phone.startsWith('00'))
        phone = `+${phone.slice(2)}`;
    if (!phone.startsWith('+') || phone.length < 10 || !/^\+[1-9]\d{7,14}$/.test(phone)) {
        throw new functions.https.HttpsError('invalid-argument', 'Invalid phone. Use E.164 like +9665xxxxxxxx');
    }
    return phone;
}
async function authenticaFetch(path, apiKey, body) {
    const res = await fetch(`${AUTHENTICA_BASE}${path}`, {
        method: 'POST',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-Authorization': apiKey,
        },
        body: JSON.stringify(body),
    });
    let json = null;
    try {
        json = await res.json();
    }
    catch {
        json = null;
    }
    return { ok: res.ok, status: res.status, json };
}
function authenticaErrorMessage(json, fallback) {
    if (!json)
        return fallback;
    if (typeof json.message === 'string' && json.message)
        return json.message;
    if (Array.isArray(json.errors) && json.errors[0]?.message)
        return json.errors[0].message;
    if (typeof json.error === 'string')
        return json.error;
    return fallback;
}
/**
 * Send OTP via Authentica SMS (template configured on server).
 */
exports.sendProviderOtp = functions
    .runWith({ timeoutSeconds: 30, memory: '256MB' })
    .https.onCall(async (data) => {
    const phone = normalizePhone(data?.phone);
    const { apiKey, templateId, method } = getAuthenticaConfig();
    const { ok, status, json } = await authenticaFetch('/send-otp', apiKey, {
        method,
        phone,
        template_id: templateId,
    });
    if (!ok || json?.success === false) {
        console.error('Authentica send-otp failed', status, json);
        throw new functions.https.HttpsError(status === 401 ? 'unauthenticated' : 'internal', authenticaErrorMessage(json, 'تعذر إرسال رمز التحقق'));
    }
    return { success: true, phone };
});
/**
 * Verify OTP with Authentica, then mint a Firebase custom token for that phone.
 */
exports.verifyProviderOtp = functions
    .runWith({ timeoutSeconds: 30, memory: '256MB' })
    .https.onCall(async (data) => {
    const phone = normalizePhone(data?.phone);
    const otp = typeof data?.otp === 'string' ? data.otp.trim() : '';
    if (!otp || otp.length < 4) {
        throw new functions.https.HttpsError('invalid-argument', 'رمز التحقق مطلوب');
    }
    const { apiKey } = getAuthenticaConfig();
    const { ok, status, json } = await authenticaFetch('/verify-otp', apiKey, {
        phone,
        otp,
    });
    const verified = ok &&
        (json?.status === true ||
            json?.success === true ||
            json?.verified === true ||
            (typeof json?.message === 'string' &&
                /verified successfully/i.test(json.message)));
    if (!verified) {
        console.error('Authentica verify-otp failed', status, json);
        throw new functions.https.HttpsError('invalid-argument', authenticaErrorMessage(json, 'رمز التحقق غير صحيح'));
    }
    let user;
    try {
        user = await admin.auth().getUserByPhoneNumber(phone);
    }
    catch (e) {
        if (e?.code !== 'auth/user-not-found') {
            console.error('getUserByPhoneNumber error', e);
            throw new functions.https.HttpsError('internal', 'تعذر التحقق من الحساب');
        }
        try {
            user = await admin.auth().createUser({ phoneNumber: phone });
        }
        catch (createErr) {
            console.error('createUser error', createErr);
            throw new functions.https.HttpsError('internal', createErr?.message || 'تعذر إنشاء الحساب');
        }
    }
    const customToken = await admin.auth().createCustomToken(user.uid, {
        phone,
        authProvider: 'authentica',
    });
    return {
        success: true,
        customToken,
        uid: user.uid,
        phone,
    };
});
//# sourceMappingURL=authenticaOtp.js.map