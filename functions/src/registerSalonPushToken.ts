import * as admin from 'firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { isSalonStaffForStylist } from './chatPush';

const SALON_PUSH_TOKENS = 'salonPushTokens';

function isValidExpoPushToken(token: unknown): token is string {
  return typeof token === 'string' && token.startsWith('ExponentPushToken[');
}

type CallablePayload = {
  expoPushToken?: string;
  stylistId?: string;
};

export const registerSalonPushToken = onCall(
  { region: 'us-central1' },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'يجب تسجيل الدخول');
    }

    const uid = request.auth.uid;
    const data = (request.data || {}) as CallablePayload;
    const expoPushToken = String(data.expoPushToken || '').trim();

    if (!isValidExpoPushToken(expoPushToken)) {
      throw new HttpsError('invalid-argument', 'توكن الإشعارات غير صالح');
    }

    const db = admin.firestore();
    const userSnap = await db.collection('users').doc(uid).get();
    const userData = userSnap.exists ? (userSnap.data() as Record<string, unknown>) : {};

    let salonId = String(data.stylistId || userData.stylistId || '').trim();
    if (!salonId) {
      const stylistSnap = await db.collection('stylists').doc(uid).get();
      if (stylistSnap.exists) salonId = uid;
    }
    if (!salonId) {
      throw new HttpsError('failed-precondition', 'تعذر تحديد حساب الصالون');
    }

    const isStaff = await isSalonStaffForStylist(db, uid, salonId);
    if (!isStaff && uid !== salonId) {
      throw new HttpsError('permission-denied', 'غير مصرح بتسجيل التوكن لهذا الصالون');
    }

    const payload = {
      expoPushToken,
      expoPushTokenUpdatedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    const batch = db.batch();
    batch.set(db.collection('users').doc(uid), payload, { merge: true });
    batch.set(
      db.collection(SALON_PUSH_TOKENS).doc(salonId),
      {
        ...payload,
        [`tokens.${uid}`]: expoPushToken,
        lastDeviceUserId: uid,
      },
      { merge: true }
    );
    batch.set(db.collection('stylists').doc(salonId), payload, { merge: true });
    await batch.commit();

    return { ok: true, salonId, userId: uid };
  }
);
