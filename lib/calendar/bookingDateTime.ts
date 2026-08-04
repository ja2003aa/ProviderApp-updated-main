import { parseAmPmTimeToMinutes } from '../chat/saudiTime';

const DEFAULT_BOOKING_DURATION_MS = 60 * 60 * 1000;

type TimestampLike = {
  toDate?: () => Date;
  seconds?: number;
};

/** Normalize Firestore/string/date values into a valid local Date. */
export function coerceToDate(value: unknown): Date | null {
  if (value == null) return null;

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  if (typeof value === 'object') {
    const timestampLike = value as TimestampLike;
    if (typeof timestampLike.toDate === 'function') {
      const parsed = timestampLike.toDate();
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }
    if (typeof timestampLike.seconds === 'number') {
      const parsed = new Date(timestampLike.seconds * 1000);
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }
  }

  return null;
}

export function normalizeBookingDateYmd(date: unknown): string | null {
  if (typeof date === 'string') {
    const match = date.match(/^(\d{4}-\d{2}-\d{2})/);
    return match ? match[1] : null;
  }

  const asDate = coerceToDate(date);
  if (!asDate) return null;

  const year = asDate.getFullYear();
  const month = String(asDate.getMonth() + 1).padStart(2, '0');
  const day = String(asDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function normalizePeriodToken(period: string): 'AM' | 'PM' | null {
  const token = period.trim().toUpperCase();
  if (token === 'AM' || token === 'PM') return token;
  if (period.includes('م')) return 'PM';
  if (period.includes('ص')) return 'AM';
  return null;
}

/** Parse booking time strings used across Firestore + customer app. */
export function parseBookingTimeString(timeStr: string, dateYmd: string): Date | null {
  const trimmed = (timeStr || '').trim();
  const dateParts = dateYmd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!trimmed || !dateParts) return null;

  const year = Number(dateParts[1]);
  const month = Number(dateParts[2]);
  const day = Number(dateParts[3]);

  const parts = trimmed.split(/\s+/);
  if (parts.length >= 2) {
    const [time, ...rest] = parts;
    const period = normalizePeriodToken(rest.join(' '));
    const [hoursRaw, minutesRaw = '0'] = time.split(':');
    let hour24 = parseInt(hoursRaw, 10);
    const minutes = parseInt(minutesRaw, 10);
    if (!Number.isFinite(hour24) || !Number.isFinite(minutes)) return null;

    if (period === 'PM' && hour24 !== 12) hour24 += 12;
    if (period === 'AM' && hour24 === 12) hour24 = 0;

    return new Date(year, month - 1, day, hour24, minutes);
  }

  const minutesOfDay = parseAmPmTimeToMinutes(trimmed);
  if (minutesOfDay == null) return null;

  const hour24 = Math.floor(minutesOfDay / 60);
  const minutes = minutesOfDay % 60;
  return new Date(year, month - 1, day, hour24, minutes);
}

export function getBookingStartMs(start: unknown): number {
  const startDate = coerceToDate(start);
  return startDate ? startDate.getTime() : Number.NaN;
}

export function getBookingEndMs(start: unknown, end?: unknown): number {
  const startMs = getBookingStartMs(start);
  if (!Number.isFinite(startMs)) return Number.NaN;

  const endDate = coerceToDate(end);
  if (endDate) {
    const endMs = endDate.getTime();
    if (Number.isFinite(endMs) && endMs > startMs) {
      return endMs;
    }
  }

  return startMs + DEFAULT_BOOKING_DURATION_MS;
}

export function isBookingStillActive(
  start: unknown,
  end: unknown,
  nowMs: number = Date.now()
): boolean {
  const endMs = getBookingEndMs(start, end);
  if (!Number.isFinite(endMs)) return false;
  return endMs > nowMs;
}
