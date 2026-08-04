import { Timestamp } from 'firebase/firestore';
import { parseAmPmTimeToMinutes, RIYADH_TZ } from './saudiTime';

/** Kept for compatibility; chats no longer expire. */
export const BOOKING_CHAT_GRACE_HOURS = 24;

/** Far-future expiry so legacy docs/rules that still check expiresAt stay open. */
export const BOOKING_CHAT_OPEN_UNTIL = new Date('2099-12-31T23:59:59.000Z');
const RIYADH_OFFSET_MS = 3 * 60 * 60 * 1000;

export function getBookingAppointmentEndMs(
  dateYmd: string | null | undefined,
  endTimeStr: string | null | undefined,
  startTimeStr: string | null | undefined,
  durationMinSnapshot: number | null = null
): number | null {
  if (!dateYmd || !/^\d{4}-\d{2}-\d{2}$/.test(dateYmd)) return null;

  let endMinutes = parseAmPmTimeToMinutes(endTimeStr || '');
  if (endMinutes === null && startTimeStr) {
    const startMin = parseAmPmTimeToMinutes(startTimeStr);
    const dur = Number(durationMinSnapshot);
    if (startMin !== null && Number.isFinite(dur) && dur > 0) {
      endMinutes = startMin + dur;
    }
  }
  if (endMinutes === null) {
    endMinutes = parseAmPmTimeToMinutes(startTimeStr || '');
  }
  if (endMinutes === null) return null;

  const [y, m, d] = dateYmd.split('-').map(Number);
  const endHour = Math.floor(endMinutes / 60);
  const endMin = endMinutes % 60;
  return Date.UTC(y, m - 1, d, endHour, endMin, 0, 0) - RIYADH_OFFSET_MS;
}

export function computeBookingChatExpiresAtMs(
  _dateYmd?: string | null,
  _endTimeStr?: string | null,
  _startTimeStr?: string | null,
  _durationMinSnapshot: number | null = null
): number {
  return BOOKING_CHAT_OPEN_UNTIL.getTime();
}

export function computeBookingChatExpiresAtTimestamp(
  _dateYmd?: string | null,
  _endTimeStr?: string | null,
  _startTimeStr?: string | null,
  _durationMinSnapshot: number | null = null
) {
  return Timestamp.fromDate(BOOKING_CHAT_OPEN_UNTIL);
}

/** Chats stay open indefinitely between provider and client. */
export function isBookingChatExpired(
  _expiresAt?: { toMillis?: () => number } | number | null,
  _nowMs = Date.now()
): boolean {
  return false;
}

export { RIYADH_TZ };
