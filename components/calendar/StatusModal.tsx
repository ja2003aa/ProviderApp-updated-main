import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { CalendarEvent, BookingStatus } from '../../types/calendar';
import { updateBookingStatus } from '../../lib/calendar/firebase';
import { NotificationService } from '../../lib/services/NotificationService';
import {
  BOOKING_CANCEL_FORBIDDEN_MESSAGE,
  bookingStatusChangeLockedMessage,
  isBookingCancellationLocked,
  isBookingStatusChangeLocked,
  isCancellationBookingStatus,
} from '../../lib/calendar/bookingStatusGuards';
import { usePermissions } from '../../hooks/usePermissions';
import { eventNeedsFinalPrice } from '../../lib/calendar/finalPriceHelpers';
import { GlassModal } from '../ui';
import { DesignSystem } from '../../utils/designSystem';
import { ClientNameWithAvatarFromEvent } from '../clients/ClientNameWithAvatar';
import { BookingStatusChips } from './BookingStatusChips';
import type { BookingStatusOption } from '../../lib/calendar/bookingStatusOptions';

const DETAILS_SURFACE_BG = 'rgba(255,255,255,0.72)';
const DETAILS_SURFACE_BORDER = 'rgba(152,132,180,0.12)';
const DETAILS_MODAL_FROST_OPACITY = 0.34;

export type StatusModalProps = {
  visible: boolean;
  event: CalendarEvent | null;
  onClose: () => void;
  onStatusUpdated?: () => void;
  onRequestFinalPrice?: (event: CalendarEvent) => void;
  formatEventDate: (date: Date) => string;
  formatTimeRange: (start: Date, end: Date) => string;
};

type StatusOption = {
  status: BookingStatus;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  enabled: boolean;
  reason?: string;
};

function getStatusText(status?: string) {
  switch (status) {
    case 'confirmed':
      return 'مؤكد';
    case 'in_progress':
      return 'قيد التنفيذ';
    case 'completed':
      return 'مكتمل';
    case 'no_show':
      return 'لم تحضر';
    case 'cancelled_by_user':
      return 'ملغي (عميلة)';
    case 'cancelled_by_provider':
      return 'ملغي (الصالون)';
    case 'pending_travel_approval':
      return 'طلب سفر — بانتظار موافقتك';
    case 'pending_travel_deposit':
      return 'بانتظار دفع العربون';
    default:
      return 'مؤكد';
  }
}

function getStatusColor(status?: string) {
  switch (status) {
    case 'confirmed':
      return '#2196F3';
    case 'in_progress':
      return '#FF9800';
    case 'completed':
      return '#4CAF50';
    case 'no_show':
      return '#F44336';
    case 'cancelled_by_user':
    case 'cancelled_by_provider':
      return '#9E9E9E';
    case 'pending_travel_approval':
      return '#8B7AA8';
    case 'pending_travel_deposit':
      return '#C4A574';
    default:
      return '#2196F3';
  }
}

function ModalHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <View style={styles.header}>
      <Text style={styles.title}>{title}</Text>
      <TouchableOpacity
        onPress={onClose}
        style={styles.closeButton}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Ionicons name="close" size={20} color={DesignSystem.colors.textSecondary} />
      </TouchableOpacity>
    </View>
  );
}

function StatusBadge({ status }: { status?: string }) {
  const color = getStatusColor(status);
  return (
    <View style={[styles.statusBadge, { backgroundColor: `${color}18` }]}>
      <View style={[styles.statusDot, { backgroundColor: color }]} />
      <Text style={[styles.statusBadgeText, { color }]}>{getStatusText(status)}</Text>
    </View>
  );
}

export const StatusModal: React.FC<StatusModalProps> = ({
  visible,
  event,
  onClose,
  onStatusUpdated,
  onRequestFinalPrice,
  formatEventDate,
  formatTimeRange,
}) => {
  const { isAdmin } = usePermissions();

  const finishWithUpdate = () => {
    if (onStatusUpdated) {
      onStatusUpdated();
      return;
    }
    onClose();
  };

  if (!visible || !event) {
    return null;
  }

  const currentStatus = event.bookingStatus || 'confirmed';
  const statusLocked = isBookingStatusChangeLocked(currentStatus);
  const eventStart = new Date(event.start);
  const eventEnd = new Date(event.end);
  const summaryTitle = event.clientName || event.serviceName || event.title || 'الموعد';

  if (statusLocked) {
    return (
      <GlassModal
        visible={visible}
        onClose={onClose}
        style={styles.modal}
        contentPadding={14}
        frostOpacity={DETAILS_MODAL_FROST_OPACITY}
      >
        <View style={styles.modalContent}>
          <ModalHeader title="حالة الموعد" onClose={onClose} />
          <View style={styles.hero}>
            <StatusBadge status={currentStatus} />
            {event.clientName ? (
              <ClientNameWithAvatarFromEvent
                event={event}
                size={34}
                textStyle={styles.summaryTitle}
                numberOfLines={2}
              />
            ) : (
              <Text style={styles.summaryTitle} numberOfLines={2}>
                {summaryTitle}
              </Text>
            )}
            <View style={styles.summaryMeta}>
              <View style={styles.summaryMetaItem}>
                <View style={styles.summaryMetaIconWrap}>
                  <Ionicons name="calendar-outline" size={14} color={DesignSystem.colors.calendarSecondary} />
                </View>
                <Text style={styles.summaryMetaText}>{formatEventDate(eventStart)}</Text>
              </View>
              <View style={styles.summaryMetaItem}>
                <View style={styles.summaryMetaIconWrap}>
                  <Ionicons name="time-outline" size={14} color={DesignSystem.colors.calendarSecondary} />
                </View>
                <Text style={styles.summaryMetaText}>{formatTimeRange(eventStart, eventEnd)}</Text>
              </View>
            </View>
          </View>
          <Text style={styles.lockedMessage}>{bookingStatusChangeLockedMessage(currentStatus)}</Text>
        </View>
      </GlassModal>
    );
  }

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
  const isFutureDay = appointmentDay > today;
  const isToday = !isPastDay && !isFutureDay;
  const isPastTime = appointmentEnd < now;

  const cancelLocked = isBookingCancellationLocked(currentStatus);

  const availableStatuses: StatusOption[] = isManualBooking
    ? [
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
      ]
    : [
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

  const handleStatusChange = async (statusOption: StatusOption) => {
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
        finishWithUpdate();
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
  };

  return (
    <GlassModal
      visible={visible}
      onClose={onClose}
      style={styles.modal}
      contentPadding={14}
      frostOpacity={DETAILS_MODAL_FROST_OPACITY}
    >
      <View style={styles.modalContent}>
        <ModalHeader title="تغيير الحالة" onClose={onClose} />

        <View style={styles.hero}>
          <StatusBadge status={currentStatus} />
          {event.clientName ? (
            <ClientNameWithAvatarFromEvent
              event={event}
              size={34}
              textStyle={styles.summaryTitle}
              numberOfLines={2}
            />
          ) : (
            <Text style={styles.summaryTitle} numberOfLines={2}>
              {summaryTitle}
            </Text>
          )}
          <View style={styles.summaryMeta}>
            <View style={styles.summaryMetaItem}>
              <View style={styles.summaryMetaIconWrap}>
                <Ionicons name="calendar-outline" size={14} color={DesignSystem.colors.calendarSecondary} />
              </View>
              <Text style={styles.summaryMetaText}>{formatEventDate(eventStart)}</Text>
            </View>
            <View style={styles.summaryMetaItem}>
              <View style={styles.summaryMetaIconWrap}>
                <Ionicons name="time-outline" size={14} color={DesignSystem.colors.calendarSecondary} />
              </View>
              <Text style={styles.summaryMetaText}>{formatTimeRange(eventStart, eventEnd)}</Text>
            </View>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          bounces={false}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>اختاري الحالة الجديدة</Text>
            <View style={styles.sectionCard}>
              <BookingStatusChips
                options={availableStatuses as BookingStatusOption[]}
                currentStatus={currentStatus}
                onSelect={(statusOption) => handleStatusChange(statusOption as StatusOption)}
              />
            </View>
          </View>
        </ScrollView>
      </View>
    </GlassModal>
  );
};

const styles = StyleSheet.create({
  modal: {
    width: '88%',
    maxWidth: 360,
  },
  modalContent: {
    flexShrink: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  title: {
    fontSize: 16,
    fontFamily: DesignSystem.typography.fontFamily.bold,
    color: DesignSystem.colors.textPrimary,
    flex: 1,
    textAlign: 'left',
  },
  closeButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  hero: {
    marginBottom: 12,
    gap: 6,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 16,
    gap: 5,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusBadgeText: {
    fontFamily: DesignSystem.typography.fontFamily.semiBold,
    fontSize: 12,
  },
  summaryTitle: {
    fontFamily: DesignSystem.typography.fontFamily.bold,
    fontSize: 17,
    color: DesignSystem.colors.textPrimary,
    textAlign: 'left',
    lineHeight: 24,
  },
  summaryMeta: {
    gap: 4,
  },
  summaryMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  summaryMetaIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: DesignSystem.colors.calendarHairline,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  summaryMetaText: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: 12,
    color: DesignSystem.colors.textSecondary,
    textAlign: 'left',
    flexShrink: 1,
  },
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  scrollContent: {
    paddingBottom: 4,
    gap: 10,
  },
  section: {
    gap: 5,
  },
  sectionTitle: {
    fontFamily: DesignSystem.typography.fontFamily.semiBold,
    fontSize: 11,
    color: DesignSystem.colors.textTertiary,
    textAlign: 'left',
    letterSpacing: 0.2,
  },
  sectionCard: {
    backgroundColor: DETAILS_SURFACE_BG,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: DETAILS_SURFACE_BORDER,
  },
  lockedMessage: {
    textAlign: 'left',
    color: DesignSystem.colors.textSecondary,
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: 13,
    lineHeight: 20,
    paddingBottom: 4,
  },
});
