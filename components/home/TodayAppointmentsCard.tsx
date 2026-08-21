import React, { useMemo } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import type { CalendarEvent } from '../../types/calendar';
import { DesignSystem } from '../../utils/designSystem';
import {
  isCancellationBookingStatus,
} from '../../lib/calendar/bookingStatusGuards';
import {
  canAdminOpenBookingChat,
  getEventBookingChatId,
  openBookingChatFromEvent,
} from '../../lib/chat/providerBookingChatAccess';
import { useAuth } from '../../context/AuthContext';
import { useChatNotifications } from '../../context/ChatNotificationContext';
import { shouldShowMapForEvent } from '../../lib/calendar/serviceLocation';
import {
  ClientPersonAvatar,
  getClientAvatarProps,
  getClientDisplayName,
} from '../clients/ClientNameWithAvatar';

const AVATAR_SIZE = 32;
const AVATAR_GAP = 10;
const NO_APPOINTMENT_ICON = require('../../assets/icons/noAppointment.png');

const MENU_DIVIDER = '#C6C6C8';

const NEUTRAL = {
  fill: '#F5F5F7',
  border: '#E8E8ED',
  icon: '#636366',
  textSecondary: '#6B6B70',
  textTertiary: '#8E8E93',
  actionText: '#3A3A3C',
};

function getTimeString(date: Date) {
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const period = hours >= 12 ? 'م' : 'ص';
  const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
  if (minutes === 0) {
    return `${displayHours} ${period}`;
  }
  return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
}

function formatTimeRange(start: Date, end: Date) {
  return `${getTimeString(start)} - ${getTimeString(end)}`;
}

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

function getEventKey(event: CalendarEvent) {
  return event.bookingDocumentId || event.id;
}

interface TodayAppointmentRowProps {
  event: CalendarEvent;
  isAdmin: boolean;
  isLast: boolean;
  onPress: () => void;
}

function TodayAppointmentRow({
  event,
  isAdmin,
  isLast,
  onPress,
}: TodayAppointmentRowProps) {
  const router = useRouter();
  const { user } = useAuth();
  const stylistId = user?.stylistId;
  const { unreadMap } = useChatNotifications();

  const isCancelled = isCancellationBookingStatus(event.bookingStatus);
  const statusColor = getStatusColor(event.bookingStatus);
  const statusLabel = getStatusText(event.bookingStatus);
  const timeRange = formatTimeRange(new Date(event.start), new Date(event.end));
  const showChat = canAdminOpenBookingChat(event, isAdmin);
  const showMaps = shouldShowMapForEvent(event);
  const hasActions = showChat || showMaps;

  const chatId = stylistId
    ? getEventBookingChatId(event, stylistId)
    : event.bookingDocumentId || event.id;
  const unreadCount = chatId ? unreadMap[chatId] || 0 : 0;
  const clientAvatar = getClientAvatarProps(event);
  const clientName = getClientDisplayName(event);

  const handleChatPress = async () => {
    if (!event.bookingDocumentId || !event.clientId || !stylistId) {
      Alert.alert('تنبيه', 'هذا الموعد غير مربوط بحجز من التطبيق — لا يمكن فتح المحادثة.');
      return;
    }
    try {
      await openBookingChatFromEvent(router, event, stylistId);
    } catch (error) {
      console.error('handleChatPress error:', error);
      Alert.alert('تعذر فتح المحادثة', 'حدث خطأ أثناء فتح المحادثة. حاولي مرة أخرى.');
    }
  };

  const handleMapsPress = async () => {
    try {
      let url: string | null = null;
      if (event.clientCoordinates) {
        const { latitude, longitude } = event.clientCoordinates;
        url = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
      } else if (event.clientAddress) {
        url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.clientAddress)}`;
      } else if (event.clientDistrict) {
        url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.clientDistrict)}`;
      }
      if (!url) {
        Alert.alert('تنبيه', 'لا يوجد موقع مسجل لهذا الحجز');
        return;
      }
      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) {
        await Linking.openURL(url);
      } else {
        Alert.alert('خطأ', 'لا يمكن فتح خرائط Google');
      }
    } catch (error) {
      console.error('Error opening Google Maps:', error);
      Alert.alert('خطأ', 'حدث خطأ أثناء فتح خرائط Google');
    }
  };

  return (
    <View
      style={[
        styles.row,
        isCancelled && styles.rowCancelled,
        !isLast && styles.rowDivider,
      ]}
      accessibilityLabel={`${event.clientName || 'عميلة'}، ${timeRange}، ${statusLabel}`}
    >
      <View style={[styles.statusStripe, { backgroundColor: statusColor }]} />

      <View style={styles.rowContent}>
        <View style={styles.appointmentMain}>
          <ClientPersonAvatar
            name={clientAvatar.name}
            userId={event.clientId}
            imageUri={clientAvatar.imageUri}
            colorIndex={clientAvatar.colorIndex}
            size={AVATAR_SIZE}
          />

          <View style={styles.appointmentDetails}>
            <TouchableOpacity onPress={onPress} activeOpacity={0.75}>
              <Text style={styles.clientName} numberOfLines={1}>
                {clientName}
              </Text>

              <View style={styles.timeRow}>
                <Text style={styles.timeText}>{timeRange}</Text>

                {hasActions ? (
                  <View style={styles.actionsRow}>
                    {showMaps ? (
                      <TouchableOpacity
                        style={styles.iconAction}
                        onPress={handleMapsPress}
                        activeOpacity={0.7}
                        accessibilityLabel="فتح الموقع"
                      >
                        <Ionicons name="map-outline" size={18} color={NEUTRAL.actionText} />
                      </TouchableOpacity>
                    ) : null}

                    {showChat ? (
                      <TouchableOpacity
                        style={styles.iconAction}
                        onPress={handleChatPress}
                        activeOpacity={0.7}
                        accessibilityLabel="محادثة العميلة"
                      >
                        <Ionicons name="chatbubble-ellipses-outline" size={18} color={NEUTRAL.actionText} />
                        {unreadCount > 0 ? (
                          <View style={styles.unreadBadge}>
                            <Text style={styles.unreadBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
                          </View>
                        ) : null}
                      </TouchableOpacity>
                    ) : null}
                  </View>
                ) : null}
              </View>

              {event.numberOfPeople && event.numberOfPeople > 1 ? (
                <View style={styles.metaLine}>
                  <Ionicons name="people-outline" size={12} color={NEUTRAL.textTertiary} />
                  <Text style={styles.metaText}>{event.numberOfPeople} أشخاص</Text>
                </View>
              ) : null}

              {event.notes ? (
                <Text style={styles.notesText} numberOfLines={2}>
                  {event.notes}
                </Text>
              ) : null}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
}

export interface TodayAppointmentsCardProps {
  appointments: CalendarEvent[];
  loading: boolean;
  isTodayOff: boolean;
  isAdmin: boolean;
  onPressAppointment: (event: CalendarEvent) => void;
  onViewAll: () => void;
}

export function TodayAppointmentsCard({
  appointments,
  loading,
  isTodayOff,
  isAdmin,
  onPressAppointment,
  onViewAll,
}: TodayAppointmentsCardProps) {
  const sortedAppointments = useMemo(
    () => [...appointments].sort((a, b) => a.start.getTime() - b.start.getTime()),
    [appointments]
  );

  const totalCount = sortedAppointments.length;

  return (
    <View style={styles.card}>
      <TouchableOpacity
        style={styles.cardHeader}
        onPress={onViewAll}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel="فتح التقويم — مواعيد اليوم"
      >
        <Text style={styles.cardTitle}>مواعيد اليوم</Text>
        {!isTodayOff && totalCount > 0 ? (
          <View style={styles.viewAllHeaderButton}>
            <Text style={styles.viewAllHeaderText}>عرض الكل ({totalCount})</Text>
            <Ionicons name="chevron-back" size={13} color={NEUTRAL.textTertiary} />
          </View>
        ) : null}
      </TouchableOpacity>

      <View style={styles.headerDivider} />

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="small" color={NEUTRAL.icon} />
          <Text style={styles.loadingText}>جاري تحميل المواعيد...</Text>
        </View>
      ) : isTodayOff ? (
        <View style={styles.offWrap}>
          <View style={styles.offPill}>
            <Ionicons name="cafe-outline" size={16} color={NEUTRAL.icon} />
            <Text style={styles.offText}>إجازة</Text>
          </View>
        </View>
      ) : totalCount === 0 ? (
        <View style={styles.emptyWrap}>
          <Image
            source={NO_APPOINTMENT_ICON}
            style={styles.emptyImage}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
          />
          <Text style={styles.emptyText}>لا توجد مواعيد اليوم</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {sortedAppointments.map((apt, index) => (
            <TodayAppointmentRow
              key={getEventKey(apt)}
              event={apt}
              isAdmin={isAdmin}
              isLast={index === sortedAppointments.length - 1}
              onPress={() => onPressAppointment(apt)}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 10,
    marginBottom: 24,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: NEUTRAL.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  cardTitle: {
    fontFamily: DesignSystem.typography.fontFamily.bold,
    fontSize: 17,
    color: DesignSystem.colors.textPrimary,
    flex: 1,
    alignSelf: 'flex-start',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: MENU_DIVIDER,
    marginHorizontal: -16,
    marginBottom: 12,
  },
  viewAllHeaderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flexShrink: 0,
  },
  viewAllHeaderText: {
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: 13,
    color: NEUTRAL.textTertiary,
  },
  loadingWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 28,
    gap: 10,
  },
  loadingText: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: 13,
    color: NEUTRAL.textSecondary,
  },
  offWrap: {
    alignItems: 'center',
    paddingVertical: 28,
  },
  offPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: NEUTRAL.fill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: NEUTRAL.border,
  },
  offText: {
    fontFamily: DesignSystem.typography.fontFamily.semiBold,
    fontSize: 14,
    color: NEUTRAL.actionText,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 20,
  },
  emptyImage: {
    width: 120,
    height: 120,
    marginBottom: 8,
  },
  emptyText: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: 14,
    color: NEUTRAL.textTertiary,
    textAlign: 'center',
  },
  list: {
    marginHorizontal: -16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingVertical: 12,
  },
  rowCancelled: {
    opacity: 0.55,
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: MENU_DIVIDER,
  },
  statusStripe: {
    width: 4,
    alignSelf: 'stretch',
    flexShrink: 0,
  },
  rowContent: {
    flex: 1,
    minWidth: 0,
    paddingStart: 12,
    paddingEnd: 16,
  },
  appointmentMain: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: AVATAR_GAP,
  },
  appointmentDetails: {
    flex: 1,
    minWidth: 0,
  },
  clientName: {
    fontFamily: DesignSystem.typography.fontFamily.bold,
    fontSize: 15,
    color: DesignSystem.colors.textPrimary,
    marginBottom: 4,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 4,
  },
  timeText: {
    fontFamily: DesignSystem.typography.fontFamily.semiBold,
    fontSize: 14,
    color: DesignSystem.colors.textPrimary,
    flexShrink: 1,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  metaText: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: 12,
    color: NEUTRAL.textTertiary,
    flex: 1,
  },
  notesText: {
    marginTop: 6,
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: 12,
    color: NEUTRAL.textSecondary,
    lineHeight: 18,
    fontStyle: 'italic',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  iconAction: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: NEUTRAL.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  unreadBadge: {
    position: 'absolute',
    top: -4,
    end: -4,
    backgroundColor: '#E53935',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  unreadBadgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '700',
  },
});
