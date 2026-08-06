import type { BookingStatus } from '../../types/calendar';
import { isCancellationBookingStatus } from './bookingStatusGuards';

/** Booking statuses that must not appear on the schedule grid or home “today” list. */
export function isCalendarHiddenBookingStatus(
  status?: BookingStatus | string | null
): boolean {
  return isCancellationBookingStatus(status);
}

export function shouldShowBookingOnCalendar(
  status?: BookingStatus | string | null
): boolean {
  return !isCalendarHiddenBookingStatus(status);
}

/** Arabic label for cancelled bookings / orders shown in the sales log. */
export function getCancelledBookingLabel(
  status?: BookingStatus | string | null
): 'ملغي (من العميلة)' | 'ملغي (آليا)' {
  if (status === 'cancelled_by_user') {
    return 'ملغي (من العميلة)';
  }
  return 'ملغي (آليا)';
}

export type OrderCancelCheck = {
  orderStatus?: string | null;
  paymentStatus?: string | null;
  status?: string | null;
  travelApprovalStatus?: string | null;
  bookingStatus?: string | null;
};

/** Detect cancelled orders from Firestore `orders` fields (client + travel flows). */
export function isCancelledOrderDoc(order: OrderCancelCheck): boolean {
  if (isCancellationBookingStatus(order.bookingStatus)) return true;

  const orderStatus = String(order.orderStatus || '').trim().toLowerCase();
  const paymentStatus = String(order.paymentStatus || '').trim().toLowerCase();
  const legacyStatus = String(order.status || '').trim().toLowerCase();
  const travelApproval = String(order.travelApprovalStatus || '').trim().toLowerCase();

  if (orderStatus === 'cancelled' || paymentStatus === 'cancelled' || legacyStatus === 'cancelled') {
    return true;
  }
  if (travelApproval === 'rejected' || travelApproval === 'expired') {
    return true;
  }
  return false;
}

/** Prefer an explicit cancellation status from linked booking doc(s). */
export function pickCancellationBookingStatus(
  statuses: Array<string | null | undefined>
): BookingStatus | null {
  for (const status of statuses) {
    if (isCancellationBookingStatus(status)) {
      return status as BookingStatus;
    }
  }
  return null;
}

export function resolveCancelledOrderLabel(
  order: OrderCancelCheck,
  linkedBookingStatus?: string | null
): string {
  const bookingStatus =
    pickCancellationBookingStatus([
      linkedBookingStatus,
      order.bookingStatus,
    ]) ?? null;

  if (bookingStatus === 'cancelled_by_user') {
    return getCancelledBookingLabel('cancelled_by_user');
  }
  if (bookingStatus === 'cancelled_by_provider') {
    return getCancelledBookingLabel('cancelled_by_provider');
  }
  const paymentStatus = String(order.paymentStatus || '').trim().toLowerCase();
  if (paymentStatus === 'cancelled' && orderStatusLooksUserInitiated(order)) {
    return getCancelledBookingLabel('cancelled_by_user');
  }
  return getCancelledBookingLabel('cancelled_by_provider');
}

function orderStatusLooksUserInitiated(order: OrderCancelCheck): boolean {
  const orderStatus = String(order.orderStatus || '').trim().toLowerCase();
  return orderStatus.includes('user') || orderStatus.includes('client');
}
