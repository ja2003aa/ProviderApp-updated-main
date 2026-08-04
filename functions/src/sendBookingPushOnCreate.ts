import * as admin from 'firebase-admin';
import * as functions from 'firebase-functions/v1';
import { sendNewBookingPush } from './bookingPush';

async function handleBookingPush(
  bookingId: string,
  booking: FirebaseFirestore.DocumentData | undefined
): Promise<void> {
  if (!booking) return;

  const db = admin.firestore();
  try {
    const result = await sendNewBookingPush(db, bookingId, booking as Record<string, unknown>);
    console.log('[sendBookingPushOnCreate] done', { bookingId, ...result });
  } catch (error) {
    console.error('[sendBookingPushOnCreate] failed', { bookingId, error });
  }
}

export const sendBookingPushOnCreate = functions.firestore
  .document('bookings/{bookingId}')
  .onCreate(async (snap, context) => {
    await handleBookingPush(context.params.bookingId as string, snap.data());
  });

export const sendBookingPushOnOrderLink = functions.firestore
  .document('bookings/{bookingId}')
  .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();
    if (!after) return;

    const beforeOrderId = String(before?.orderId || '').trim();
    const afterOrderId = String(after.orderId || '').trim();
    if (!afterOrderId || beforeOrderId === afterOrderId) return;

    await handleBookingPush(context.params.bookingId as string, after);
  });
