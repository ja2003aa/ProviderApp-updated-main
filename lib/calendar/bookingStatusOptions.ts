import { Alert } from 'react-native';
import type { Ionicons } from '@expo/vector-icons';
import type { BookingStatus, CalendarEvent } from '../../types/calendar';
import { updateBookingStatus } from './firebase';
import { NotificationService } from '../services/NotificationService';
import {
  BOOKING_CANCEL_FORBIDDEN_MESSAGE,
  isBookingCancellationLocked,
  isCancellationBookingStatus,
} from './bookingStatusGuards';
import { eventNeedsFinalPrice } from './finalPriceHelpers';

export type BookingStatusOption = {
  status: BookingStatus;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  enabled: boolean;
  reason?: string;
};

export function buildAvailableBookingStatuses(
  event: CalendarEvent,
  isAdmin: boolean
): BookingStatusOption[] {
  const currentStatus = event.bookingStatus || 'confirmed';
  const isManualBooking =
    !event.orderFirestoreId &&
    (!!event.bookingDocumentId ? event.id === event.bookingDocumentId : true);
  const now = new Date();
  const appointmentStart = new Date(event.start);
  const appointmentEnd = new Date(event.end);

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const appointmentDay = new Date(appointmentStart);
  appointmentDay.setHours(0, 0, 0, 0);

  const isPastDay = appointmentDay < today;
  const isToday = appointmentDay.getTime() === today.getTime();
  const isPastTime = appointmentEnd < now;

  if (isManualBooking) {
    return [
      {
        status: 'completed',
        label: 'مكتمل',
        icon: 'checkmark-done-circle',
        enabled:
          currentStatus !== 'completed' && currentStatus !== 'cancelled_by_provider',
        reason:
          currentStatus === 'cancelled_by_provider'
            ? 'الحجز ملغي - لا يمكن تحويله إلى مكتمل'
            : undefined,
      },
    ];
  }

  return [
    {
      status: 'confirmed',
      label: 'مؤكد',
      icon: 'checkmark-circle',
      enabled: isAdmin ? true : currentStatus !== 'confirmed' && !isPastDay,
      reason: isAdmin
        ? undefined
        : isPastDay
          ? 'لا يمكن تغيير الحالة - الموعد في يوم سابق'
          : undefined,
    },
    {
      status: 'in_progress',
      label: 'قيد التنفيذ',
      icon: 'play-circle',
      enabled: isAdmin
        ? true
        : currentStatus !== 'in_progress' &&
          isToday &&
          currentStatus !== 'completed' &&
          currentStatus !== 'cancelled_by_provider',
      reason: isAdmin
        ? undefined
        : isPastDay
          ? 'لا يمكن بدء الخدمة - الموعد في يوم سابق'
          : currentStatus === 'completed'
            ? 'الخدمة مكتملة بالفعل'
            : currentStatus === 'cancelled_by_user' ||
                currentStatus === 'cancelled_by_provider'
              ? 'الحجز ملغي'
              : undefined,
    },
    {
      status: 'completed',
      label: 'مكتمل',
      icon: 'checkmark-done-circle',
      enabled: isAdmin
        ? true
        : currentStatus !== 'completed' && currentStatus !== 'cancelled_by_provider',
      reason: isAdmin
        ? undefined
        : currentStatus === 'cancelled_by_provider'
          ? 'الحجز ملغي - لا يمكن تحويله إلى مكتمل'
          : undefined,
    },
    {
      status: 'no_show',
      label: 'لم تحضر',
      icon: 'close-circle',
      enabled: isAdmin
        ? true
        : currentStatus !== 'no_show' &&
          (isPastDay || isPastTime) &&
          currentStatus !== 'completed' &&
          currentStatus !== 'cancelled_by_provider',
      reason: isAdmin
        ? undefined
        : !isPastDay && !isPastTime
          ? 'لا يمكن تحديد "لم تحضر" قبل انتهاء الموعد'
          : currentStatus === 'completed'
            ? 'الخدمة مكتملة'
            : currentStatus === 'cancelled_by_provider'
              ? 'الحجز ملغي'
              : undefined,
    },
  ];
}

type ChangeBookingStatusParams = {
  event: CalendarEvent;
  statusOption: BookingStatusOption;
  onRequestFinalPrice?: (event: CalendarEvent) => void;
  onSuccess?: () => void;
};

export async function changeBookingStatus({
  event,
  statusOption,
  onRequestFinalPrice,
  onSuccess,
}: ChangeBookingStatusParams): Promise<void> {
  const currentStatus = event.bookingStatus || 'confirmed';
  const cancelLocked = isBookingCancellationLocked(currentStatus);

  if (!statusOption.enabled) {
    if (statusOption.reason) {
      Alert.alert('غير متاح', statusOption.reason);
    }
    return;
  }

  if (isCancellationBookingStatus(statusOption.status) && cancelLocked) {
    Alert.alert('غير متاح', BOOKING_CANCEL_FORBIDDEN_MESSAGE);
    return;
  }

  if (statusOption.status === 'completed' && eventNeedsFinalPrice(event)) {
    const buttons: { text: string; style?: 'cancel' | 'default'; onPress?: () => void }[] = [
      { text: 'إلغاء', style: 'cancel' },
    ];
    if (onRequestFinalPrice) {
      buttons.push({
        text: 'تثبيت السعر',
        onPress: () => onRequestFinalPrice(event),
      });
    }
    Alert.alert(
      'تثبيت السعر مطلوب',
      'يجب تثبيت السعر النهائي لخدمات نطاق السعر قبل إكمال الموعد.',
      buttons
    );
    return;
  }

  const applyStatus = async () => {
    try {
      const documentId = event.bookingDocumentId;
      if (!documentId) {
        console.error('❌ CRITICAL: No bookingDocumentId found for appointment:', event.id);
        Alert.alert('خطأ', 'لا يمكن تحديث الحالة: معرف الموعد غير موجود');
        return;
      }
      if (isCancellationBookingStatus(statusOption.status)) {
        try {
          await NotificationService.getInstance().cancelReminder(event.id);
        } catch (cancelError) {
          console.warn('Failed to cancel appointment notification:', cancelError);
        }
      }
      await updateBookingStatus(documentId, statusOption.status);
      onSuccess?.();
    } catch (error) {
      console.error('Error updating status:', error);
      const message =
        error instanceof Error && error.message === BOOKING_CANCEL_FORBIDDEN_MESSAGE
          ? BOOKING_CANCEL_FORBIDDEN_MESSAGE
          : 'فشل تحديث الحالة';
      Alert.alert('خطأ', message);
    }
  };

  if (statusOption.status === 'cancelled_by_provider') {
    Alert.alert('تأكيد الإلغاء', 'هل أنتِ متأكدة من إلغاء هذا الحجز؟', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'تأكيد', style: 'destructive', onPress: applyStatus },
    ]);
    return;
  }

  await applyStatus();
}
