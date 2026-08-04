"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BOOKING_CANCEL_FORBIDDEN_MESSAGE = exports.NON_CANCELLABLE_BOOKING_STATUSES = void 0;
exports.isCancellationBookingStatus = isCancellationBookingStatus;
exports.isBookingCancellationLocked = isBookingCancellationLocked;
exports.isBookingStatusChangeLocked = isBookingStatusChangeLocked;
exports.canOpenBookingStatusModal = canOpenBookingStatusModal;
exports.canCancelOrDeleteBooking = canCancelOrDeleteBooking;
exports.bookingStatusChangeLockedMessage = bookingStatusChangeLockedMessage;
/** Statuses that cannot be cancelled, deleted, or moved back to open states. */
exports.NON_CANCELLABLE_BOOKING_STATUSES = new Set([
    'confirmed',
    'in_progress',
    'completed',
    'no_show',
    'rescheduled',
    'cancelled_by_user',
    'cancelled_by_provider',
]);
exports.BOOKING_CANCEL_FORBIDDEN_MESSAGE = 'لا يمكن إلغاء أو حذف الموعد بعد تأكيده.';
function isCancellationBookingStatus(status) {
    return status === 'cancelled_by_user' || status === 'cancelled_by_provider';
}
function isBookingCancellationLocked(status) {
    if (!status)
        return false;
    return exports.NON_CANCELLABLE_BOOKING_STATUSES.has(status);
}
/** @deprecated use isBookingCancellationLocked — kept for status-modal lock */
function isBookingStatusChangeLocked(status) {
    if (!status)
        return false;
    return (status === 'completed' ||
        status === 'cancelled_by_user' ||
        status === 'cancelled_by_provider');
}
function canOpenBookingStatusModal(status, hasPermission = true) {
    return hasPermission && !isBookingStatusChangeLocked(status);
}
function canCancelOrDeleteBooking(status, hasPermission = true) {
    return hasPermission && !isBookingCancellationLocked(status);
}
function bookingStatusChangeLockedMessage(status) {
    if (status === 'completed') {
        return 'الخدمة مكتملة — لا يمكن تعديل حالة هذا الموعد.';
    }
    if (status === 'cancelled_by_user' || status === 'cancelled_by_provider') {
        return 'الحجز ملغي — لا يمكن تعديل حالة هذا الموعد.';
    }
    if (isBookingCancellationLocked(status)) {
        return exports.BOOKING_CANCEL_FORBIDDEN_MESSAGE;
    }
    return 'لا يمكن تعديل حالة هذا الموعد.';
}
