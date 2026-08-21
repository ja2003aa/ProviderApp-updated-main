import {
  normalizeBookingDateYmd,
  parseBookingTimeString,
} from '../calendar/bookingDateTime';
import {
  PERSONAL_EVENT_SERVICE_ID,
  PERSONAL_EVENT_SOURCE,
} from '../calendar/personalEventConstants';

const DEFAULT_DURATION_MINUTES = 60;

/** Statuses that no longer hold the calendar — they cannot keep the app unlocked. */
const CLOSED_STATUSES: ReadonlySet<string> = new Set([
  'cancelled_by_user',
  'cancelled_by_provider',
  'cancelled_by_customer',
  'completed',
  'no_show',
]);

export type RawBooking = Record<string, unknown>;

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Personal calendar blocks live in `bookings` too, but they are not client work,
 * so they must not keep a lapsed account unlocked.
 */
export function isPersonalBookingDoc(booking: RawBooking): boolean {
  if (booking.isPersonalEvent === true) return true;
  if (readString(booking.bookingSource).toLowerCase() === PERSONAL_EVENT_SOURCE) {
    return true;
  }
  return readString(booking.serviceID) === PERSONAL_EVENT_SERVICE_ID;
}

/** When the appointment frees the calendar again — `NaN` when the times are unreadable. */
export function readBookingEndMs(booking: RawBooking): number {
  const dateYmd = normalizeBookingDateYmd(booking.date);
  if (!dateYmd) return Number.NaN;

  const startRaw = readString(booking.time) || readString(booking.startTime);
  const start = startRaw ? parseBookingTimeString(startRaw, dateYmd) : null;
  if (!start) return Number.NaN;

  const endRaw = readString(booking.endTime);
  const end = endRaw ? parseBookingTimeString(endRaw, dateYmd) : null;
  if (end && end.getTime() > start.getTime()) return end.getTime();

  const durationRaw =
    booking.duration ?? (booking as { durationMinSnapshot?: unknown }).durationMinSnapshot;
  const parsed = Number.parseInt(String(durationRaw ?? ''), 10);
  const minutes = Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_DURATION_MINUTES;
  return start.getTime() + minutes * 60_000;
}

/** Client appointments that still hold the calendar keep a lapsed account unlocked. */
export function countsTowardRemainingWork(booking: RawBooking): boolean {
  if (isPersonalBookingDoc(booking)) return false;
  return !CLOSED_STATUSES.has(readString(booking.bookingStatus));
}

/**
 * Latest end time among the salon's remaining client appointments — `null` when none.
 * Unreadable documents are skipped rather than treated as "nothing left".
 */
export function resolveLastClientBookingEndMs(
  bookings: Iterable<RawBooking>
): number | null {
  let lastEndMs: number | null = null;
  for (const booking of bookings) {
    if (!countsTowardRemainingWork(booking)) continue;
    const endMs = readBookingEndMs(booking);
    if (!Number.isFinite(endMs)) continue;
    if (lastEndMs == null || endMs > lastEndMs) lastEndMs = endMs;
  }
  return lastEndMs;
}
