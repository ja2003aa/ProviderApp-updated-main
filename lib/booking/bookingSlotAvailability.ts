import type { CalendarEvent } from '../../types/calendar';
import {
  doesTravelBookingLockDay,
  sameLocalCalendarDay,
} from './travelBookingPolicy';

export type TravelDayLockHit = {
  locked: boolean;
  event?: CalendarEvent;
  reason?: string;
};

/**
 * A pending travel request locks the full day for that employee column.
 * Confirmed / cancelled travel does not use this path.
 */
export function findTravelDayLock(
  day: Date,
  employeeId: string,
  events: CalendarEvent[],
  excludeEventId?: string
): TravelDayLockHit {
  const empId = String(employeeId || '').trim();
  if (!empId) return { locked: false };

  for (const ev of events) {
    if (excludeEventId && (ev.id === excludeEventId || ev.bookingDocumentId === excludeEventId)) {
      continue;
    }
    if (String(ev.employeeId || '').trim() !== empId) continue;
    if (!doesTravelBookingLockDay(ev.bookingStatus)) continue;
    if (!sameLocalCalendarDay(new Date(ev.start), day)) continue;

    return {
      locked: true,
      event: ev,
      reason: 'اليوم مقفول بسبب طلب سفر معلّق',
    };
  }

  return { locked: false };
}

export function isEmployeeDayLockedByTravel(
  day: Date,
  employeeId: string,
  events: CalendarEvent[],
  excludeEventId?: string
): boolean {
  return findTravelDayLock(day, employeeId, events, excludeEventId).locked;
}
