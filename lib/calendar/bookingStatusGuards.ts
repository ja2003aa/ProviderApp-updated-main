import type { BookingStatus } from '../../types/calendar';
import {
  TRAVEL_PENDING_APPROVAL_STATUS,
  TRAVEL_PENDING_DEPOSIT_STATUS,
} from '../booking/travelBookingPolicy';

/** Statuses that cannot be cancelled, deleted, or moved back to open states. */
export const NON_CANCELLABLE_BOOKING_STATUSES = new Set<BookingStatus>([
  'confirmed',
  'in_progress',
  'completed',
  'no_show',
  'rescheduled' as BookingStatus,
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

export function isTravelPipelineBookingStatus(
  status?: BookingStatus | string | null
): boolean {
  return (
    status === TRAVEL_PENDING_APPROVAL_STATUS ||
    status === TRAVEL_PENDING_DEPOSIT_STATUS
  );
}

export function isBookingCancellationLocked(
  status?: BookingStatus | string | null
): boolean {
  if (!status) return false;
  if (isTravelPipelineBookingStatus(status)) return true;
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
    status === 'cancelled_by_provider' ||
    isTravelPipelineBookingStatus(status)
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
  if (status === TRAVEL_PENDING_APPROVAL_STATUS) {
    return 'طلب سفر بانتظار موافقتك — استخدمي نافذة الموافقة أو الرفض.';
  }
  if (status === TRAVEL_PENDING_DEPOSIT_STATUS) {
    return 'بانتظار دفع العربون من العميلة — لا يمكن تعديل الحالة أو السعر من هنا.';
  }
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
