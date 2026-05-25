import { Timestamp } from 'firebase/firestore';
import { parseAmPmTimeToMinutes, RIYADH_TZ } from './saudiTime';

export const BOOKING_CHAT_GRACE_HOURS = 24;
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
  dateYmd: string | null | undefined,
  endTimeStr: string | null | undefined,
  startTimeStr: string | null | undefined,
  durationMinSnapshot: number | null = null
): number | null {
  const endMs = getBookingAppointmentEndMs(
    dateYmd,
    endTimeStr,
    startTimeStr,
    durationMinSnapshot
  );
  if (endMs == null) return null;
  return endMs + BOOKING_CHAT_GRACE_HOURS * 60 * 60 * 1000;
}

export function computeBookingChatExpiresAtTimestamp(
  dateYmd: string | null | undefined,
  endTimeStr: string | null | undefined,
  startTimeStr: string | null | undefined,
  durationMinSnapshot: number | null = null
) {
  const ms = computeBookingChatExpiresAtMs(
    dateYmd,
    endTimeStr,
    startTimeStr,
    durationMinSnapshot
  );
  if (ms == null) return null;
  return Timestamp.fromMillis(ms);
}

export function isBookingChatExpired(
  expiresAt: { toMillis?: () => number } | number | null | undefined,
  nowMs = Date.now()
): boolean {
  if (!expiresAt) return true;
  const ms =
    typeof (expiresAt as { toMillis?: () => number }).toMillis === 'function'
      ? (expiresAt as { toMillis: () => number }).toMillis()
      : typeof expiresAt === 'number'
        ? expiresAt
        : null;
  if (ms == null) return true;
  return nowMs >= ms;
}

export { RIYADH_TZ };
