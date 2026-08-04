/**
 * Authentica OTP → Firebase custom token
 *
 * Unauthenticated callables (user is not signed in yet).
 * API key must live in Functions env/secrets — never in the mobile app.
 */

import * as functions from 'firebase-functions/v1';
import * as admin from 'firebase-admin';
import * as fs from 'fs';
import * as path from 'path';

/** Load functions/.env into process.env when present (local + deployed source). */
function loadLocalEnvFile() {
  try {
    const envPath = path.join(__dirname, '..', '.env');
    if (!fs.existsSync(envPath)) return;
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      const value = trimmed.slice(eq + 1).trim();
      if (key && process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  } catch {
    // ignore
  }
}

loadLocalEnvFile();

const AUTHENTICA_BASE = 'https://api.authentica.sa/api/v2';

function getAuthenticaConfig() {
  const apiKey =
    process.env.AUTHENTICA_API_KEY ||
    (functions.config().authentica && functions.config().authentica.key) ||
    '';
  const templateId = Number(
    process.env.AUTHENTICA_TEMPLATE_ID ||
      (functions.config().authentica && functions.config().authentica.template_id) ||
      8
  );
  const method = (
    process.env.AUTHENTICA_METHOD ||
    (functions.config().authentica && functions.config().authentica.method) ||
    'sms'
  ).toLowerCase();

  if (!apiKey) {
    throw new functions.https.HttpsError(
      'failed-precondition',
      'Authentica API key is not configured on the server'
    );
  }

  return { apiKey, templateId, method: method as 'sms' | 'whatsapp' | 'email' };
}

function normalizePhone(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new functions.https.HttpsError('invalid-argument', 'phone is required');
  }
  let phone = raw.trim().replace(/\s/g, '');
  if (phone.startsWith('00')) phone = `+${phone.slice(2)}`;
  if (!phone.startsWith('+') || phone.length < 10 || !/^\+[1-9]\d{7,14}$/.test(phone)) {
    throw new functions.https.HttpsError(
      'invalid-argument',
      'Invalid phone. Use E.164 like +9665xxxxxxxx'
    );
  }
  return phone;
}

async function authenticaFetch(
  path: string,
  apiKey: string,
  body: Record<string, unknown>
): Promise<{ ok: boolean; status: number; json: any }> {
  const res = await fetch(`${AUTHENTICA_BASE}${path}`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Authorization': apiKey,
    },
    body: JSON.stringify(body),
  });

  let json: any = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }

  return { ok: res.ok, status: res.status, json };
}

function authenticaErrorMessage(json: any, fallback: string): string {
  if (!json) return fallback;
  if (typeof json.message === 'string' && json.message) return json.message;
  if (Array.isArray(json.errors) && json.errors[0]?.message) return json.errors[0].message;
  if (typeof json.error === 'string') return json.error;
  return fallback;
}

/**
 * Send OTP via Authentica SMS (template configured on server).
 */
export const sendProviderOtp = functions
  .runWith({ timeoutSeconds: 30, memory: '256MB' })
  .https.onCall(async (data: any) => {
    const phone = normalizePhone(data?.phone);
    const { apiKey, templateId, method } = getAuthenticaConfig();

    const { ok, status, json } = await authenticaFetch('/send-otp', apiKey, {
      method,
      phone,
      template_id: templateId,
    });

    if (!ok || json?.success === false) {
      console.error('Authentica send-otp failed', status, json);
      throw new functions.https.HttpsError(
        status === 401 ? 'unauthenticated' : 'internal',
        authenticaErrorMessage(json, 'تعذر إرسال رمز التحقق')
      );
    }

    return { success: true, phone };
  });

/**
 * Verify OTP with Authentica, then mint a Firebase custom token for that phone.
 */
export const verifyProviderOtp = functions
  .runWith({ timeoutSeconds: 30, memory: '256MB' })
  .https.onCall(async (data: any) => {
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

    const verified =
      ok &&
      (json?.status === true ||
        json?.success === true ||
        json?.verified === true ||
        (typeof json?.message === 'string' &&
          /verified successfully/i.test(json.message)));

    if (!verified) {
      console.error('Authentica verify-otp failed', status, json);
      throw new functions.https.HttpsError(
        'invalid-argument',
        authenticaErrorMessage(json, 'رمز التحقق غير صحيح')
      );
    }

    let user: admin.auth.UserRecord;
    try {
      user = await admin.auth().getUserByPhoneNumber(phone);
    } catch (e: any) {
      if (e?.code !== 'auth/user-not-found') {
        console.error('getUserByPhoneNumber error', e);
        throw new functions.https.HttpsError('internal', 'تعذر التحقق من الحساب');
      }
      try {
        user = await admin.auth().createUser({ phoneNumber: phone });
      } catch (createErr: any) {
        console.error('createUser error', createErr);
        throw new functions.https.HttpsError(
          'internal',
          createErr?.message || 'تعذر إنشاء الحساب'
        );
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
