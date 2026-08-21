import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { STYLIST_ID_QUERY_FIELDS } from '../resolveStylistId';
import { resolveLastClientBookingEndMs, type RawBooking } from './bookingWindow';

/**
 * When the salon's last remaining client appointment ends, in ms — `null` when none is left.
 *
 * Read-only and deliberately lightweight: no user enrichment and no client upserts,
 * unlike `subscribeToBookings`. Only call it for a lapsed subscription, since it scans
 * the salon's bookings. Throws on permission/network failure so callers can fail open.
 */
export async function fetchLastClientBookingEndMs(
  stylistId: string
): Promise<number | null> {
  const salonId = stylistId.trim();
  if (!salonId) return null;

  const bookingsRef = collection(db, 'bookings');
  const byId = new Map<string, RawBooking>();

  for (const field of STYLIST_ID_QUERY_FIELDS) {
    const snapshot = await getDocs(query(bookingsRef, where(field, '==', salonId)));
    snapshot.forEach((docSnap) => {
      if (!byId.has(docSnap.id)) byId.set(docSnap.id, docSnap.data() as RawBooking);
    });
  }

  return resolveLastClientBookingEndMs(byId.values());
}
