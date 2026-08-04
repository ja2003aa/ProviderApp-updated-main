import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GlassModal } from '../../components/ui';
import { DesignSystem } from '../../utils/designSystem';

const DETAILS_SURFACE_BG = 'rgba(255,255,255,0.72)';
const DETAILS_SURFACE_BORDER = 'rgba(152,132,180,0.12)';
import type { CalendarEvent, Employee } from '../../types/calendar';
import { getTypeName } from '../../lib/calendar/manualBookingHelpers';
import {
  canOpenBookingStatusModal,
  canCancelOrDeleteBooking,
  bookingStatusChangeLockedMessage,
  isBookingStatusChangeLocked,
} from '../../lib/calendar/bookingStatusGuards';
import {
  buildAvailableBookingStatuses,
  changeBookingStatus,
} from '../../lib/calendar/bookingStatusOptions';
import { BookingStatusChips } from './BookingStatusChips';
import { ClientNameWithAvatarFromEvent } from '../clients/ClientNameWithAvatar';
import { ProviderClientReviewSection } from '../reviews/ProviderClientReviewSection';

interface EventDetailsModalProps {
  visible: boolean;
  onClose: () => void;
  event: CalendarEvent | null;
  employees: Employee[];
  providerServices: any[];
  isAdmin: boolean;
  isExpert: boolean;
  currentEmployeeId?: string;
  formatEventDate?: (date: Date) => string;
  formatTimeRange?: (start: Date, end: Date) => string;
  onRequestFinalPrice?: (event: CalendarEvent) => void;
  onDeletePress: (event: CalendarEvent) => void;
}

import {
  getServiceLocationLabel,
} from '../../lib/calendar/serviceLocation';

function defaultFormatTime(d: Date) {
  let h = d.getHours();
  const m = d.getMinutes();
  const p = h >= 12 ? 'م' : 'ص';
  h = h % 12 || 12;
  return `${h}:${m.toString().padStart(2, '0')} ${p}`;
}

function defaultFormatEventDate(date: Date) {
  const dayName = date.toLocaleDateString('ar-SA-u-nu-latn', { weekday: 'long' });
  const dayNumber = date.getDate();
  const monthName = date.toLocaleDateString('ar-SA-u-nu-latn', { month: 'long' });
  return `${dayName} ${dayNumber} ${monthName}`;
}

function defaultFormatTimeRange(start: Date, end: Date) {
  return `${defaultFormatTime(start)} - ${defaultFormatTime(end)}`;
}

interface InfoRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  label?: string;
  value: string;
  isLast?: boolean;
  action?: {
    icon: keyof typeof Ionicons.glyphMap;
    onPress: () => void;
    color?: string;
    accessibilityLabel: string;
  };
}

function InfoRow({ icon, label, value, isLast, action }: InfoRowProps) {
  return (
    <View style={[styles.infoRow, isLast && styles.infoRowLast]}>
      <View style={styles.infoIconWrap}>
        <Ionicons name={icon} size={16} color={DesignSystem.colors.calendarSecondary} />
      </View>
      <Text style={styles.infoText} numberOfLines={2}>
        {label ? <Text style={styles.infoLabel}>{label}: </Text> : null}
        {value}
      </Text>
      {action ? (
        <TouchableOpacity
          style={styles.quickAction}
          onPress={action.onPress}
          activeOpacity={0.7}
          accessibilityLabel={action.accessibilityLabel}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        >
          <Ionicons
            name={action.icon}
            size={17}
            color={action.color ?? DesignSystem.colors.primary}
          />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

interface SectionProps {
  title?: string;
  children: React.ReactNode;
}

function Section({ title, children }: SectionProps) {
  const childArray = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={styles.section}>
      {title ? <Text style={styles.sectionTitle}>{title}</Text> : null}
      <View style={styles.sectionCard}>
        {childArray.map((child, index) =>
          React.isValidElement(child)
            ? React.cloneElement(child as React.ReactElement<{ isLast?: boolean }>, {
                isLast: index === childArray.length - 1,
              })
            : child
        )}
      </View>
    </View>
  );
}

export function EventDetailsModal({
  visible,
  onClose,
  event,
  employees,
  providerServices,
  isAdmin,
  isExpert,
  currentEmployeeId,
  formatEventDate = defaultFormatEventDate,
  formatTimeRange = defaultFormatTimeRange,
  onRequestFinalPrice,
  onDeletePress,
}: EventDetailsModalProps) {
  if (!visible || !event) {
    return null;
  }

  const employee = employees.find((e) => e.id === event.employeeId);
  const eventWithNames = event as CalendarEvent & {
    employeeName?: string;
    providerName?: string;
  };
  const employeeName =
    employee?.name || eventWithNames.employeeName || eventWithNames.providerName || 'غير معروفة';
  const serviceName = event.serviceName || getTypeName(event.type, undefined, providerServices);
  const serviceTypeLabel = getServiceLocationLabel(event);
  const summaryTitle = event.clientName || serviceName || event.title || 'الموعد';

  const eventStart = new Date(event.start);
  const eventEnd = new Date(event.end);
  const eventDateStr = formatEventDate(eventStart);
  const timeRangeStr = formatTimeRange(eventStart, eventEnd);

  const eventEmpId = String(event.employeeId || '');
  const currentEmpId = String(currentEmployeeId || '');
  const canDelete = isAdmin || (isExpert && eventEmpId === currentEmpId && currentEmpId !== '');

  const showStatusOptions = canOpenBookingStatusModal(event.bookingStatus, canDelete);
  const statusLocked = isBookingStatusChangeLocked(event.bookingStatus);
  const showDeleteBtn = canCancelOrDeleteBooking(event.bookingStatus, canDelete);
  const currentStatus = event.bookingStatus || 'confirmed';
  const availableStatuses = buildAvailableBookingStatuses(event, isAdmin);

  const handleDeletePress = () => {
    Alert.alert('حذف الموعد', 'هل أنتِ متأكدة من حذف هذا الموعد؟', [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'حذف',
        style: 'destructive',
        onPress: () => {
          onClose();
          onDeletePress(event);
        },
      },
    ]);
  };

  const handleStatusChange = (statusOption: (typeof availableStatuses)[number]) => {
    void changeBookingStatus({
      event,
      statusOption,
      onRequestFinalPrice,
    });
  };

  const detailRows = [
    <InfoRow key="date" icon="calendar-outline" value={eventDateStr} />,
    <InfoRow key="time" icon="time-outline" value={timeRangeStr} />,
    <InfoRow key="employee" icon="person-outline" value={employeeName} />,
    serviceName ? (
      <InfoRow key="service" icon="sparkles-outline" value={serviceName} />
    ) : null,
    serviceTypeLabel ? (
      <InfoRow key="location" icon="location-outline" value={serviceTypeLabel} />
    ) : null,
    event.numberOfPeople && event.numberOfPeople > 1 ? (
      <InfoRow
        key="people"
        icon="people-outline"
        label="عدد الأشخاص"
        value={String(event.numberOfPeople)}
      />
    ) : null,
  ].filter(Boolean);

  return (
    <GlassModal
      visible={visible}
      onClose={onClose}
      style={styles.modal}
      contentPadding={14}
      frostOpacity={0.34}
    >
      <View style={styles.modalContent}>
        <View style={styles.header}>
          <Text style={styles.title}>تفاصيل الموعد</Text>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="close" size={20} color={DesignSystem.colors.textSecondary} />
          </TouchableOpacity>
        </View>

        <View style={styles.hero}>
          {event.clientName ? (
            <ClientNameWithAvatarFromEvent
              event={event}
              size={36}
              textStyle={styles.clientName}
              style={styles.clientNameRow}
              numberOfLines={2}
            />
          ) : (
            <Text style={styles.clientName} numberOfLines={2}>
              {summaryTitle}
            </Text>
          )}
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          bounces={false}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
        >
          {detailRows.length > 0 ? <Section>{detailRows}</Section> : null}

          {event.notes ? (
            <Section title="ملاحظات">
              <Text style={styles.notesText}>{event.notes}</Text>
            </Section>
          ) : null}

          {currentStatus === 'completed' && event.orderFirestoreId ? (
            <ProviderClientReviewSection orderId={String(event.orderFirestoreId)} />
          ) : null}

          {showStatusOptions ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>الحالة</Text>
              <BookingStatusChips
                options={availableStatuses}
                currentStatus={currentStatus}
                onSelect={handleStatusChange}
              />
            </View>
          ) : statusLocked && currentStatus !== 'completed' ? (
            <Text style={styles.lockedMessage}>
              {bookingStatusChangeLockedMessage(event.bookingStatus)}
            </Text>
          ) : null}

          <View style={styles.footer}>
            {showDeleteBtn ? (
              <TouchableOpacity
                style={styles.deleteButton}
                onPress={handleDeletePress}
                activeOpacity={0.7}
              >
                <Text style={styles.deleteButtonText}>حذف الموعد</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </ScrollView>
      </View>
    </GlassModal>
  );
}

const styles = StyleSheet.create({
  modal: {
    width: '88%',
    maxWidth: 360,
  },
  modalContent: {
    flexShrink: 1,
    minHeight: 0,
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
    gap: 8,
  },
  clientNameRow: {
    alignSelf: 'stretch',
  },
  clientName: {
    fontFamily: DesignSystem.typography.fontFamily.bold,
    fontSize: 17,
    color: DesignSystem.colors.textPrimary,
    textAlign: 'left',
    lineHeight: 24,
  },
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
    minHeight: 0,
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
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: DETAILS_SURFACE_BORDER,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.06)',
    gap: 8,
  },
  infoRowLast: {
    borderBottomWidth: 0,
  },
  infoIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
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
  infoText: {
    flex: 1,
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: 13,
    color: DesignSystem.colors.textPrimary,
    textAlign: 'left',
    lineHeight: 19,
  },
  infoLabel: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: 12,
    color: DesignSystem.colors.textTertiary,
  },
  quickAction: {
    width: 32,
    height: 32,
    borderRadius: 16,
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
  notesText: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: 13,
    color: DesignSystem.colors.textSecondary,
    textAlign: 'left',
    lineHeight: 20,
    paddingVertical: 8,
    paddingHorizontal: 2,
  },
  footer: {
    gap: 8,
    marginTop: 2,
  },
  lockedMessage: {
    textAlign: 'left',
    color: DesignSystem.colors.textSecondary,
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: 13,
    lineHeight: 20,
    paddingBottom: 4,
  },
  deleteButton: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  deleteButtonText: {
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: 13,
    color: DesignSystem.colors.error,
  },
});
