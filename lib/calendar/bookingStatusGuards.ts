import type { BookingStatus } from '../../types/calendar';

/** Statuses that cannot be cancelled, deleted, or moved back to open states. */
export const NON_CANCELLABLE_BOOKING_STATUSES = new Set<BookingStatus>([
  'confirmed',
  'in_progress',
  'completed',
  'no_show',
  'rescheduled',
  'cancelled_by_user',
  'cancelled_by_provider',
]);

export const BOOKING_CANCEL_FORBIDDEN_MESSAGE =
  'لا يمكن إلغاء أو حذف الموعد بعد تأكيده.';

export function isCancellationBookingStatus(
  status?: BookingStatus | string | null
): boolean {
  return status === 'cancelled_by_user' || status === 'cancelled_by_provider';
}

export function isBookingCancellationLocked(
  status?: BookingStatus | string | null
): boolean {
  if (!status) return false;
  return NON_CANCELLABLE_BOOKING_STATUSES.has(status as BookingStatus);
}

/** @deprecated use isBookingCancellationLocked — kept for status-modal lock */
export function isBookingStatusChangeLocked(
  status?: BookingStatus | string | null
): boolean {
  if (!status) return false;
  return (
    status === 'completed' ||
    status === 'cancelled_by_user' ||
    status === 'cancelled_by_provider'
  );
}

export function canOpenBookingStatusModal(
  status?: BookingStatus | string | null,
  hasPermission = true
): boolean {
  return hasPermission && !isBookingStatusChangeLocked(status);
}

export function canCancelOrDeleteBooking(
  status?: BookingStatus | string | null,
  hasPermission = true
): boolean {
  return hasPermission && !isBookingCancellationLocked(status);
}

export function bookingStatusChangeLockedMessage(
  status?: BookingStatus | string | null
): string {
  if (status === 'completed') {
    return 'الخدمة مكتملة — لا يمكن تعديل حالة هذا الموعد.';
  }
  if (status === 'cancelled_by_user' || status === 'cancelled_by_provider') {
    return 'الحجز ملغي — لا يمكن تعديل حالة هذا الموعد.';
  }
  if (isBookingCancellationLocked(status)) {
    return BOOKING_CANCEL_FORBIDDEN_MESSAGE;
  }
  return 'لا يمكن تعديل حالة هذا الموعد.';
}
