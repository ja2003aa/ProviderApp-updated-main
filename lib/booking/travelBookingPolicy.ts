/**
 * Travel booking policy helpers for the Artist (provider) app.
 * Deadlines and status transitions are owned by the server (client app Cloud Functions).
 * Do not write pricing / grandTotal / confirmed status from the client.
 */

export const TRAVEL_SERVICE_TIER = 'travel' as const;

export type TravelApprovalStatus = 'pending' | 'approved' | 'rejected' | 'expired';

export const TRAVEL_PENDING_APPROVAL_STATUS = 'pending_travel_approval' as const;
export const TRAVEL_PENDING_DEPOSIT_STATUS = 'pending_travel_deposit' as const;

/** Statuses that lock the full calendar day for the assigned employee. */
export const TRAVEL_DAY_LOCK_STATUSES = new Set<string>([
  TRAVEL_PENDING_APPROVAL_STATUS,
  TRAVEL_PENDING_DEPOSIT_STATUS,
]);

export function isTravelServiceTier(tier?: string | null): boolean {
  return String(tier || '').trim().toLowerCase() === TRAVEL_SERVICE_TIER;
}

export function isTravelPendingApprovalStatus(status?: string | null): boolean {
  return status === TRAVEL_PENDING_APPROVAL_STATUS;
}

export function isTravelAwaitingDepositStatus(status?: string | null): boolean {
  return status === TRAVEL_PENDING_DEPOSIT_STATUS;
}

/** Ghost calendar rendering (awaiting artist reply or client deposit). */
export function isTravelGhostBookingStatus(status?: string | null): boolean {
  return TRAVEL_DAY_LOCK_STATUSES.has(String(status || ''));
}

export function doesTravelBookingLockDay(status?: string | null): boolean {
  return isTravelGhostBookingStatus(status);
}

/** Artist may approve/reject only while waiting for her reply. */
export function canArtistRespondToTravelRequest(params: {
  bookingStatus?: string | null;
  travelApprovalStatus?: string | null;
  serviceTier?: string | null;
}): boolean {
  const { bookingStatus, travelApprovalStatus, serviceTier } = params;
  if (isTravelPendingApprovalStatus(bookingStatus)) return true;
  if (
    isTravelServiceTier(serviceTier) &&
    travelApprovalStatus === 'pending' &&
    !isTravelAwaitingDepositStatus(bookingStatus)
  ) {
    // Defensive: some docs may lag bookingStatus; still treat pending approval as actionable.
    return bookingStatus == null || bookingStatus === 'pending_travel_approval';
  }
  return false;
}

export function coerceTravelDeadline(value: unknown): Date | null {
  if (value == null) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'object' && value !== null && typeof (value as { toDate?: () => Date }).toDate === 'function') {
    try {
      const d = (value as { toDate: () => Date }).toDate();
      return Number.isNaN(d.getTime()) ? null : d;
    } catch {
      return null;
    }
  }
  if (typeof value === 'object' && value !== null && typeof (value as { seconds?: number }).seconds === 'number') {
    const d = new Date((value as { seconds: number }).seconds * 1000);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    const ms = value < 1e12 ? value * 1000 : value;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === 'string' && value.trim()) {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

/** Arabic deadline text — no countdown. */
export function formatTravelDeadlineArabic(date: Date | null | undefined): string {
  if (!date || Number.isNaN(date.getTime())) return '—';
  try {
    const dayName = date.toLocaleDateString('ar-SA-u-nu-latn', { weekday: 'long' });
    const dayNumber = date.getDate();
    const monthName = date.toLocaleDateString('ar-SA-u-nu-latn', { month: 'long' });
    let h = date.getHours();
    const m = date.getMinutes();
    const period = h >= 12 ? 'م' : 'ص';
    h = h % 12 || 12;
    const time = m === 0 ? `${h} ${period}` : `${h}:${String(m).padStart(2, '0')} ${period}`;
    return `${dayName} ${dayNumber} ${monthName} — ${time}`;
  } catch {
    return date.toISOString();
  }
}

export function getTravelBookingStatusLabel(status?: string | null): string | null {
  switch (status) {
    case TRAVEL_PENDING_APPROVAL_STATUS:
      return 'طلب سفر — بانتظار موافقتك';
    case TRAVEL_PENDING_DEPOSIT_STATUS:
      return 'بانتظار دفع العربون';
    default:
      return null;
  }
}

export function sameLocalCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}
