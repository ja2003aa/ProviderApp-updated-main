import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';

function firstNonEmptyString(...values: unknown[]): string | null {
  for (const value of values) {
    const text = String(value ?? '').trim();
    if (text) return text;
  }
  return null;
}

/** Salon Firestore doc id (employees use users.stylistId; owners often use auth uid). */
export async function resolveSalonProviderIdForAuthUser(authUid: string): Promise<string> {
  try {
    const userSnap = await getDoc(doc(db, 'users', authUid));
    if (userSnap.exists()) {
      const data = userSnap.data() as Record<string, unknown>;
      const profile =
        data.providerProfile && typeof data.providerProfile === 'object'
          ? (data.providerProfile as Record<string, unknown>)
          : null;
      const stylistId = firstNonEmptyString(profile?.stylistId, data.stylistId);
      if (stylistId) {
        return stylistId;
      }
    }
  } catch (error) {
    console.warn('Could not resolve stylistId from users doc:', error);
  }
  return authUid;
}

export async function resolveSalonProviderIdForCurrentUser(): Promise<string | null> {
  const authUid = auth.currentUser?.uid;
  if (!authUid) {
    return null;
  }
  return resolveSalonProviderIdForAuthUser(authUid);
}

export function orderBelongsToSalonProvider(
  order: {
    providerId?: string | null;
    stylistId?: string | null;
    stylistID?: string | null;
  },
  salonProviderId: string
): boolean {
  const salonId = String(salonProviderId ?? '').trim();
  if (!salonId) return false;
  return [order.stylistId, order.stylistID, order.providerId].some(
    (value) => String(value ?? '').trim() === salonId
  );
}
