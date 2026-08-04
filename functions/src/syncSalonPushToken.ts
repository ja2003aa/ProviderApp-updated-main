import * as admin from 'firebase-admin';
import * as functions from 'firebase-functions/v1';
import { FieldValue } from 'firebase-admin/firestore';

const SALON_PUSH_TOKENS = 'salonPushTokens';

function isValidExpoPushToken(token: unknown): token is string {
  return typeof token === 'string' && token.startsWith('ExponentPushToken[');
}

async function resolveSalonIdsForUser(
  db: admin.firestore.Firestore,
  userId: string,
  userData: Record<string, unknown>
): Promise<string[]> {
  const salonIds = new Set<string>();

  const stylistIdField = String(userData.stylistId || '').trim();
  if (stylistIdField) salonIds.add(stylistIdField);

  const stylistSnap = await db.collection('stylists').doc(userId).get();
  if (stylistSnap.exists) salonIds.add(userId);

  return [...salonIds];
}

export const syncSalonPushToken = functions.firestore
  .document('users/{userId}')
  .onWrite(async (change, context) => {
    const after = change.after.exists ? (change.after.data() as Record<string, unknown>) : null;
    if (!after) return;

    const token = after.expoPushToken;
    if (!isValidExpoPushToken(token)) return;

    const userId = context.params.userId as string;
    const db = admin.firestore();
    const salonIds = await resolveSalonIdsForUser(db, userId, after);
    if (!salonIds.length) return;

    const batch = db.batch();
    for (const salonId of salonIds) {
      const ref = db.collection(SALON_PUSH_TOKENS).doc(salonId);
      batch.set(
        ref,
        {
          expoPushToken: token,
          [`tokens.${userId}`]: token,
          lastDeviceUserId: userId,
          expoPushTokenUpdatedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }
    await batch.commit();

    functions.logger.info('[syncSalonPushToken] synced', { userId, salonIds });
  });
