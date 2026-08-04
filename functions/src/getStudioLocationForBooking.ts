import * as admin from 'firebase-admin';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import {
  bookingStylistId,
  canRevealStudioLocationForBooking,
  normalizeStudioCoords,
  type StudioPrivateLocation,
} from './studioLocationLogic';

type CallablePayload = {
  bookingId?: string;
};

const STYLISTS = 'stylists';
const BOOKINGS = 'bookings';
const PRIVATE_COLLECTION = 'private';
const LOCATION_DOC = 'location';

async function loadStudioPrivateLocation(stylistId: string): Promise<StudioPrivateLocation | null> {
  const db = admin.firestore();
  const privateSnap = await db
    .collection(STYLISTS)
    .doc(stylistId)
    .collection(PRIVATE_COLLECTION)
    .doc(LOCATION_DOC)
    .get();

  if (privateSnap.exists) {
    const data = privateSnap.data() || {};
    return {
      coords: normalizeStudioCoords(data.coords),
      address: typeof data.address === 'string' ? data.address : null,
    };
  }

  const stylistSnap = await db.collection(STYLISTS).doc(stylistId).get();
  if (!stylistSnap.exists) return null;

  const legacyCoords = normalizeStudioCoords(stylistSnap.data()?.coords);
  if (!legacyCoords) return null;

  return {
    coords: legacyCoords,
    address: null,
  };
}

/**
 * Returns the artist's precise studio location only when:
 * - caller owns the booking
 * - booking is confirmed or in progress (studio visit)
 * - booking is not a home-service visit
 */
export const getStudioLocationForBooking = onCall(
  { region: 'us-central1' },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'يجب تسجيل الدخول');
    }

    const data = (request.data || {}) as CallablePayload;
    const bookingId = String(data.bookingId || '').trim();
    if (!bookingId) {
      throw new HttpsError('invalid-argument', 'bookingId مطلوب');
    }

    const db = admin.firestore();
    const bookingSnap = await db.collection(BOOKINGS).doc(bookingId).get();
    if (!bookingSnap.exists) {
      throw new HttpsError('not-found', 'الحجز غير موجود');
    }

    const booking = bookingSnap.data() as Record<string, unknown>;
    const userId = String(booking.userId || '').trim();
    if (userId !== request.auth.uid) {
      throw new HttpsError('permission-denied', 'لا يمكن عرض موقع هذا الحجز');
    }

    if (!canRevealStudioLocationForBooking(booking)) {
      throw new HttpsError(
        'failed-precondition',
        'موقع الاستوديو متاح فقط لحجوزات الاستوديو المؤكدة أو الجارية'
      );
    }

    const stylistId = bookingStylistId(booking);
    if (!stylistId) {
      throw new HttpsError('failed-precondition', 'بيانات الحجز غير مكتملة');
    }

    const location = await loadStudioPrivateLocation(stylistId);
    if (!location?.coords && !location?.address) {
      throw new HttpsError('not-found', 'موقع الاستوديو غير متوفر');
    }

    return {
      coords: location.coords,
      address: location.address,
    };
  }
);
