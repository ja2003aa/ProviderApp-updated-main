import { coerceToDate } from './bookingDateTime';

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function sameLocalDay(a: Date, b: Date): boolean {
  return startOfLocalDay(a).getTime() === startOfLocalDay(b).getTime();
}

function isTomorrow(appointmentStart: Date, now: Date): boolean {
  const tomorrow = startOfLocalDay(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return startOfLocalDay(appointmentStart).getTime() === tomorrow.getTime();
}

function formatFutureAppointmentDate(date: Date): string {
  const dayName = date.toLocaleDateString('ar-SA-u-nu-latn', { weekday: 'long' });
  const dayNumber = date.getDate();
  const monthName = date.toLocaleDateString('ar-SA-u-nu-latn', { month: 'long' });
  return `${dayName} ${dayNumber} ${monthName}`;
}

function formatCountdownClock(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/**
 * Returns badge text for the next-appointment hero card, or null when no badge should show.
 * - Tomorrow → "غداً"
 * - Later → weekday + day + month (e.g. "السبت 2 أغسطس")
 * - Today, in progress → "جاري الآن"
 * - Today, > 1 hour until start → "لاحقاً اليوم"
 * - Today, < 1 hour → "متبقي 00:45 دقيقة"
 */
export function getNextAppointmentBadgeText(
  start: Date,
  end: Date,
  now: Date = new Date()
): string | null {
  const startDate = coerceToDate(start);
  const endDate = coerceToDate(end);
  const nowDate = coerceToDate(now);
  if (!startDate || !endDate || !nowDate) {
    return null;
  }

  if (!sameLocalDay(startDate, nowDate)) {
    if (isTomorrow(startDate, nowDate)) {
      return 'غداً';
    }
    return formatFutureAppointmentDate(startDate);
  }

  const startMs = startDate.getTime();
  const endMs = endDate.getTime();
  const nowMs = nowDate.getTime();

  if (nowMs >= startMs && nowMs < endMs) {
    return 'جاري الآن';
  }

  if (nowMs >= endMs) {
    return null;
  }

  const msUntilStart = startMs - nowMs;
  const oneHourMs = 60 * 60 * 1000;

  if (msUntilStart > oneHourMs) {
    return 'لاحقاً اليوم';
  }

  if (msUntilStart < 60 * 1000) {
    return 'بعد قليل';
  }

  const minutesRemaining = Math.min(59, Math.floor(msUntilStart / (60 * 1000)));
  const clock = formatCountdownClock(minutesRemaining);
  return `متبقي ${clock} دقيقة`;
}
