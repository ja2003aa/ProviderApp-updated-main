import * as admin from 'firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import * as functions from 'firebase-functions/v1';
import { DateTime } from 'luxon';
import {
  debugSalonPushTokenLookup,
  getSalonPushTokens,
  sendExpoPushMessages,
} from './chatPush';

const BOOKING_PUSH_DEDUP = 'bookingPushDedup';
const SAUDI_TZ = 'Asia/Riyadh';
const BOOKINGS_CHANNEL_ID = 'bookings';
const STYLISTS = 'stylists';

type BookingRecord = Record<string, unknown>;

function readBookingSource(booking: BookingRecord): string {
  return String(
    booking.bookingSource || booking.source || booking.createdSource || ''
  )
    .trim()
    .toLowerCase();
}

async function resolveSalonAccountId(
  db: admin.firestore.Firestore,
  booking: BookingRecord
): Promise<string> {
  const stylistId = String(booking.stylistId || booking.stylistID || '').trim();
  const providerId = String(booking.providerId || '').trim();

  if (stylistId && !stylistId.startsWith('team_')) return stylistId;
  if (providerId && !providerId.startsWith('team_')) return providerId;

  const teamMemberId = stylistId.startsWith('team_')
    ? stylistId
    : providerId.startsWith('team_')
      ? providerId
      : '';
  if (!teamMemberId) return stylistId || providerId;

  const stylistsSnap = await db.collection(STYLISTS).get();
  for (const docSnap of stylistsSnap.docs) {
    const team = docSnap.data()?.team;
    if (!Array.isArray(team)) continue;
    const matched = team.some((member) => {
      if (!member || typeof member !== 'object') return false;
      const memberId = String((member as Record<string, unknown>).id || '').trim();
      return memberId === teamMemberId;
    });
    if (matched) return docSnap.id;
  }

  return stylistId || providerId;
}

/**
 * Notify salon staff for client-app bookings, not provider manual entries.
 */
export function shouldNotifySalonForNewBooking(booking: BookingRecord): boolean {
  const source = readBookingSource(booking);
  if (source === 'provider_manual' || source === 'provider') {
    return false;
  }
  if (source === 'personal_event') {
    return false;
  }

  const orderId = typeof booking.orderId === 'string' ? booking.orderId.trim() : '';
  if (orderId) return true;

  const userId = String(booking.userId || '').trim();
  if (!userId) return false;

  if (source === 'client' || source === 'customer' || source === 'customer_app') {
    return true;
  }

  const createdBy = String(booking.createdBy || '')
    .trim()
    .toLowerCase();
  if (createdBy === 'client' || createdBy === 'customer') {
    return true;
  }

  const baseTotal = Number(booking.baseTotal ?? 0);
  const basePrice = Number(booking.basePrice ?? 0);
  if (baseTotal > 0 || basePrice > 0) return true;

  return true;
}

async function claimBookingPushDedup(
  db: admin.firestore.Firestore,
  bookingId: string
): Promise<boolean> {
  const dedupRef = db.collection(BOOKING_PUSH_DEDUP).doc(bookingId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(dedupRef);
    if (snap.exists) return false;
    tx.set(dedupRef, {
      createdAt: FieldValue.serverTimestamp(),
    });
    return true;
  });
}

async function resolveClientName(
  db: admin.firestore.Firestore,
  booking: BookingRecord
): Promise<string> {
  const snapshot =
    typeof booking.clientNameSnapshot === 'string'
      ? booking.clientNameSnapshot.trim()
      : '';
  if (snapshot) return snapshot;

  const userId = String(booking.userId || '').trim();
  if (!userId) return 'عميلة';

  const userSnap = await db.collection('users').doc(userId).get();
  if (!userSnap.exists) return 'عميلة';

  const data = userSnap.data() || {};
  const name = String(data.displayName || data.name || data.fullName || '').trim();
  return name || 'عميلة';
}

const GREGORIAN_MONTHS_AR = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
] as const;

function formatGregorianDateLabel(dt: DateTime): string {
  const month = GREGORIAN_MONTHS_AR[dt.month - 1] || '';
  return `${dt.day} ${month} ${dt.year}`;
}

export function formatAppointmentWhen(booking: BookingRecord): string {
  const dateYmd = String(booking.date || '').slice(0, 10);
  const time = String(booking.time || booking.startTime || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateYmd)) {
    return time || 'موعد جديد';
  }

  const dt = DateTime.fromISO(dateYmd, { zone: SAUDI_TZ });
  const dateLabel = dt.isValid ? formatGregorianDateLabel(dt) : dateYmd;
  return time ? `${dateLabel} • ${time}` : dateLabel;
}

export async function sendNewBookingPush(
  db: admin.firestore.Firestore,
  bookingId: string,
  booking: BookingRecord
): Promise<{ sent: boolean; recipientCount: number; reason?: string }> {
  if (!shouldNotifySalonForNewBooking(booking)) {
    functions.logger.info('[bookingPush] skipped non-client booking', { bookingId });
    return { sent: false, recipientCount: 0, reason: 'skipped_non_client' };
  }

  const stylistId = await resolveSalonAccountId(db, booking);
  if (!stylistId) {
    functions.logger.warn('[bookingPush] missing stylistId', { bookingId });
    return { sent: false, recipientCount: 0, reason: 'missing_stylist' };
  }

  const status = String(booking.bookingStatus || 'confirmed').trim();
  if (status === 'cancelled_by_user' || status === 'cancelled_by_provider') {
    return { sent: false, recipientCount: 0, reason: 'cancelled' };
  }

  const shouldSend = await claimBookingPushDedup(db, bookingId);
  if (!shouldSend) {
    functions.logger.info('[bookingPush] duplicate skipped', { bookingId });
    return { sent: false, recipientCount: 0, reason: 'duplicate' };
  }

  const tokens = await getSalonPushTokens(db, stylistId);
  if (!tokens.length) {
    await db.collection(BOOKING_PUSH_DEDUP).doc(bookingId).delete().catch(() => {});
    const lookup = await debugSalonPushTokenLookup(db, stylistId);
    functions.logger.info('[bookingPush] no recipient tokens', {
      bookingId,
      stylistId,
      lookup,
    });
    return { sent: false, recipientCount: 0, reason: 'no_tokens' };
  }

  const clientName = await resolveClientName(db, booking);
  const serviceName =
    String(booking.serviceNameSnapshot || booking.serviceName || 'خدمة').trim() ||
    'خدمة';
  const whenLabel = formatAppointmentWhen(booking);

  await sendExpoPushMessages(tokens, {
    title: 'حجز جديد',
    body: `${clientName} — ${serviceName}\n${whenLabel}`,
    channelId: BOOKINGS_CHANNEL_ID,
    data: {
      type: 'new_booking',
      bookingId,
      stylistId,
    },
  });

  functions.logger.info('[bookingPush] sent', {
    bookingId,
    stylistId,
    recipientCount: tokens.length,
  });

  return { sent: true, recipientCount: tokens.length };
}
