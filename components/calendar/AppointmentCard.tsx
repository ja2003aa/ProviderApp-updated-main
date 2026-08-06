import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AnimatedCard } from '../ui/AnimatedCard';
import type { CalendarEvent } from '../../types/calendar';
import {
  bookingStatusChangeLockedMessage,
  canOpenBookingStatusModal,
} from '../../lib/calendar/bookingStatusGuards';
import {
  getStatusBackgroundColor,
  getStatusColor,
} from '../../lib/calendar/bookingStatusColors';
import {
  canAdminOpenBookingChat,
  getEventBookingChatId,
  openBookingChatFromEvent,
} from '../../lib/chat/providerBookingChatAccess';
import { usePermissions } from '../../hooks/usePermissions';
import { useAuth } from '../../context/AuthContext';
import { DesignSystem } from '../../utils/designSystem';
import { useChatNotifications } from '../../context/ChatNotificationContext';
import { ClientNameWithAvatarFromEvent } from '../clients/ClientNameWithAvatar';

// Helper to get time string from Date in Arabic
const getTimeString = (date: Date) => {
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const period = hours >= 12 ? 'م' : 'ص';
  const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
  
  if (minutes === 0) {
    return `${displayHours} ${period}`;
  } else {
    return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
  }
};

// Helper to format time range
const formatTimeRange = (start: Date, end: Date) => {
  const startTime = getTimeString(start);
  const endTime = getTimeString(end);
  return `${startTime} - ${endTime}`;
};

// Helper to format date (simplified version - can be customized via props)
const formatEventDate = (date: Date) => {
  const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const monthNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const dayName = dayNames[date.getDay()];
  const day = date.getDate();
  const month = monthNames[date.getMonth()];
  return `${dayName} ${day} ${month}`;
};

const CARD_ROW_LTR = { direction: 'ltr' as const };
export const APPOINTMENT_LIST_HORIZONTAL_PADDING = 16;
export const APPOINTMENT_LIST_TIME_COLUMN_WIDTH = 54;
export const APPOINTMENT_LIST_TIME_COLUMN_PADDING_RIGHT = 10;
export const APPOINTMENT_LIST_COLUMN_GAP = 10;
const CALENDAR_AVATAR_SIZE = 30;
const CALENDAR_AVATAR_GAP = 8;

import { shouldShowMapForEvent } from '../../lib/calendar/serviceLocation';
import {
  canShowFinalPriceAction,
  eventNeedsFinalPrice,
} from '../../lib/calendar/finalPriceHelpers';
import {
  getPersonalEventBarShell,
  isPersonalEvent,
} from '../../lib/calendar/personalEvent';

// Helper to get status text
const getStatusText = (status?: string) => {
  switch (status) {
    case 'confirmed': return 'مؤكد';
    case 'in_progress': return 'قيد التنفيذ';
    case 'completed': return 'مكتمل';
    case 'no_show': return 'لم تحضر';
    case 'cancelled_by_user': return 'ملغي (عميلة)';
    case 'cancelled_by_provider': return 'ملغي (الصالون)';
    case 'pending_travel_approval': return 'طلب سفر — بانتظار موافقتك';
    case 'pending_travel_deposit': return 'بانتظار دفع العربون';
    default: return 'مؤكد';
  }
};

export interface AppointmentCardProps {
  event: CalendarEvent;
  employeeName?: string;
  canUpdateStatus?: boolean;
  onPress?: (event: CalendarEvent) => void;
  onStatusPress?: (event: CalendarEvent) => void;
  onFinalPricePress?: (event: CalendarEvent) => void;
  formatDate?: (date: Date) => string;
  variant?: 'calendar' | 'home';
}

export const AppointmentCard: React.FC<AppointmentCardProps> = ({
  event,
  employeeName,
  canUpdateStatus = false,
  onPress,
  onStatusPress,
  onFinalPricePress,
  formatDate = formatEventDate,
  variant = 'calendar',
}) => {
  const router = useRouter();
  const { isAdmin } = usePermissions();
  const { user } = useAuth();
  const stylistId = user?.stylistId;
  const { unreadMap } = useChatNotifications();
  const showChatButton = canAdminOpenBookingChat(event, isAdmin);

  const chatId = stylistId ? getEventBookingChatId(event, stylistId) : event.bookingDocumentId || event.id;
  const unreadCount = chatId ? unreadMap[chatId] || 0 : 0;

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
        const encodedAddress = encodeURIComponent(event.clientDistrict || '');
        url = `https://www.google.com/maps/search/?api=1&query=${encodedAddress}`;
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

  const statusChangeAllowed = canOpenBookingStatusModal(event.bookingStatus, canUpdateStatus);

  const handleStatusPress = () => {
    if (!canUpdateStatus) {
      Alert.alert('غير متاح', 'ليس لديكِ صلاحية لتغيير الحالة');
      return;
    }

    if (!statusChangeAllowed) {
      Alert.alert('غير متاح', bookingStatusChangeLockedMessage(event.bookingStatus));
      return;
    }

    const now = new Date();
    const appointmentStart = new Date(event.start);
    const isFuture = appointmentStart > now;

    if (isFuture) {
      Alert.alert(
        'غير متاح',
        'لا يمكن تعديل الحالة قبل تاريخ ووقت الموعد المحدد',
        [{ text: 'موافق', style: 'default' }]
      );
      return;
    }

    if (onStatusPress) {
      onStatusPress(event);
    }
  };

  const styles = variant === 'home' ? homeStyles : calendarStyles;
  const statusColor = getStatusColor(event.bookingStatus);
  const statusText = getStatusText(event.bookingStatus);
  const startTime = getTimeString(new Date(event.start));
  const endTime = getTimeString(new Date(event.end));
  const showMapsButton = shouldShowMapForEvent(event);
  const showFinalPriceButton = canShowFinalPriceAction(event) && !!onFinalPricePress;
  const finalPricePending = eventNeedsFinalPrice(event);
  const hasActionIcons = showChatButton || showMapsButton || showFinalPriceButton;
  const personal = isPersonalEvent(event);
  const personalTitle = event.personalEventTitle || event.title || 'حدث شخصي';
  const personalPerson = event.personalEventPerson?.trim() || '';
  const serviceLabel = personal
    ? personalTitle
    : event.serviceName || event.title;

  if (variant === 'calendar') {
    return (
      <AnimatedCard
        style={[
          calendarStyles.appointmentItem,
            personal
            ? { backgroundColor: getPersonalEventBarShell(event).backgroundColor }
            : { backgroundColor: getStatusBackgroundColor(event.bookingStatus) },
        ]}
        onPress={() => onPress?.(event)}
      >
        <View style={[calendarStyles.cardRow, CARD_ROW_LTR]}>
          <View style={calendarStyles.timeColumn}>
            <Text style={calendarStyles.timePrimary}>{startTime}</Text>
            <Text style={calendarStyles.timeSecondary}>{endTime}</Text>
          </View>

          <View style={calendarStyles.detailsColumn}>
            <View style={calendarStyles.titleBlock}>
              {personal ? (
                <>
                  <Text style={calendarStyles.appointmentTitle} numberOfLines={1}>
                    {personalPerson || personalTitle}
                  </Text>
                  {personalPerson ? (
                    <Text style={calendarStyles.appointmentServiceName} numberOfLines={1}>
                      {personalTitle}
                    </Text>
                  ) : null}
                </>
              ) : (
              <ClientNameWithAvatarFromEvent
                event={event}
                size={CALENDAR_AVATAR_SIZE}
                textStyle={calendarStyles.appointmentTitle}
                style={calendarStyles.clientNameRow}
                numberOfLines={1}
              />
              )}

              {(serviceLabel || hasActionIcons) && !personal ? (
                <View style={[calendarStyles.serviceRow, CARD_ROW_LTR]}>
                  {hasActionIcons ? (
                    <View style={calendarStyles.actionGroup}>
                      {showChatButton ? (
                        <TouchableOpacity
                          style={calendarStyles.metaIconButton}
                          onPress={(e) => {
                            e.stopPropagation();
                            handleChatPress();
                          }}
                          activeOpacity={0.7}
                          accessibilityLabel="محادثة العميلة"
                        >
                          <Ionicons
                            name="chatbubble-ellipses-outline"
                            size={16}
                            color={DesignSystem.colors.calendarSecondary}
                          />
                          {unreadCount > 0 && (
                            <View style={calendarStyles.unreadBadge}>
                              <Text style={calendarStyles.unreadBadgeText}>
                                {unreadCount > 9 ? '9+' : unreadCount}
                              </Text>
                            </View>
                          )}
                        </TouchableOpacity>
                      ) : null}
                      {showMapsButton ? (
                        <TouchableOpacity
                          style={calendarStyles.metaIconButton}
                          onPress={(e) => {
                            e.stopPropagation();
                            handleMapsPress();
                          }}
                          activeOpacity={0.7}
                          accessibilityLabel="فتح الموقع"
                        >
                          <Ionicons name="map-outline" size={16} color={DesignSystem.colors.calendarSecondary} />
                        </TouchableOpacity>
                      ) : null}
                      {showFinalPriceButton ? (
                        <TouchableOpacity
                          style={[
                            calendarStyles.metaIconButton,
                            finalPricePending && calendarStyles.metaIconButtonPending,
                          ]}
                          onPress={(e) => {
                            e.stopPropagation();
                            onFinalPricePress?.(event);
                          }}
                          activeOpacity={0.7}
                          accessibilityLabel="تثبيت السعر النهائي"
                        >
                          <Ionicons
                            name="pricetag-outline"
                            size={16}
                            color={finalPricePending ? '#FF9800' : DesignSystem.colors.calendarSecondary}
                          />
                          {finalPricePending ? <View style={calendarStyles.pendingDot} /> : null}
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ) : (
                    <View style={calendarStyles.serviceRowSpacer} />
                  )}

                  {serviceLabel ? (
                    <Text style={calendarStyles.appointmentServiceName} numberOfLines={1}>
                      {serviceLabel}
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </View>

            {event.notes ? (
              <Text style={calendarStyles.appointmentNotes} numberOfLines={1}>
                {event.notes}
              </Text>
            ) : null}
          </View>
        </View>
      </AnimatedCard>
    );
  }

  return (
    <AnimatedCard 
      style={styles.appointmentItem}
      onPress={() => onPress?.(event)}
    >
      {/* Header: Client Name and Service Type Badge */}
      <View style={styles.appointmentHeader}>
        <View style={{ flex: 1 }}>
          <ClientNameWithAvatarFromEvent
            event={event}
            size={34}
            textStyle={styles.appointmentTitle}
            numberOfLines={1}
          />
          {event.serviceName && (
            <Text style={styles.appointmentServiceName} numberOfLines={1}>
              {event.serviceName}
            </Text>
          )}
        </View>
      </View>
      
      {/* Status Section */}
      <View style={styles.appointmentStatusSection}>
        <Text style={styles.appointmentStatusLabel}>الحالة</Text>
        {event.bookingStatus && (
          statusChangeAllowed ? (
            <TouchableOpacity
              style={[
                styles.appointmentStatusBadgeLarge,
                { backgroundColor: statusColor },
              ]}
              onPress={handleStatusPress}
              activeOpacity={0.7}
            >
              <Text style={styles.appointmentStatusBadgeLargeText}>
                {statusText}
              </Text>
              <Ionicons name="chevron-down" size={18} color="#fff" style={{ marginRight: 6 }} />
            </TouchableOpacity>
          ) : (
            <View
              style={[
                styles.appointmentStatusBadgeLarge,
                { backgroundColor: statusColor },
              ]}
            >
              <Text style={styles.appointmentStatusBadgeLargeText}>
                {statusText}
              </Text>
            </View>
          )
        )}
      </View>
      
      {/* Compact Details Row */}
      <View style={styles.appointmentDetailsCompact}>
        {/* Date */}
        <View style={styles.appointmentDetailCompactItem}>
          <Ionicons name="calendar-outline" size={14} color="#666" />
          <Text style={styles.appointmentDetailCompactText} numberOfLines={1}>
            {formatDate(event.start)}
          </Text>
        </View>
        
        {/* Time */}
        <View style={styles.appointmentDetailCompactItem}>
          <Ionicons name="time-outline" size={14} color="#666" />
          <Text style={styles.appointmentDetailCompactText} numberOfLines={1}>
            {formatTimeRange(event.start, event.end)}
          </Text>
        </View>
        
        {/* Employee */}
        {employeeName && (
          <View style={styles.appointmentDetailCompactItem}>
            <Ionicons name="person-outline" size={14} color="#666" />
            <Text style={styles.appointmentDetailCompactText} numberOfLines={1}>
              {employeeName}
            </Text>
          </View>
        )}
        
        {/* Action Buttons */}
        <View style={styles.appointmentActionsCompact}>
          {showChatButton ? (
            <TouchableOpacity
              style={styles.appointmentChatButtonCompact}
              onPress={(e) => {
                e.stopPropagation();
                handleChatPress();
              }}
              activeOpacity={0.7}
              accessibilityLabel="محادثة العميلة"
            >
              <Ionicons name="chatbubble-ellipses-outline" size={22} color={DesignSystem.colors.primary} />
              {unreadCount > 0 && (
                <View style={{
                  position: 'absolute',
                  top: -4,
                  right: -4,
                  backgroundColor: '#E53935',
                  minWidth: 16,
                  height: 16,
                  borderRadius: 8,
                  justifyContent: 'center',
                  alignItems: 'center',
                  paddingHorizontal: 4,
                  borderWidth: 1.5,
                  borderColor: '#fff',
                }}>
                  <Text style={{ color: 'white', fontSize: 9, fontWeight: 'bold' }}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          ) : null}
          
          {showMapsButton ? (
            <TouchableOpacity 
              style={styles.appointmentMapsButtonCompact}
              onPress={(e) => {
                e.stopPropagation();
                handleMapsPress();
              }}
              activeOpacity={0.7}
            >
              <Ionicons name="location" size={16} color="#fff" />
            </TouchableOpacity>
          ) : null}

          {showFinalPriceButton ? (
            <TouchableOpacity
              style={[
                styles.appointmentFinalPriceButtonCompact,
                finalPricePending && styles.appointmentFinalPriceButtonPending,
              ]}
              onPress={(e) => {
                e.stopPropagation();
                onFinalPricePress?.(event);
              }}
              activeOpacity={0.7}
              accessibilityLabel="تثبيت السعر النهائي"
            >
              <Ionicons
                name="pricetag-outline"
                size={18}
                color={finalPricePending ? '#FF9800' : DesignSystem.colors.primary}
              />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
      
      {/* Notes */}
      {event.notes && (
        <View style={styles.appointmentNotesContainer}>
          <Text style={styles.appointmentNotes} numberOfLines={2}>{event.notes}</Text>
        </View>
      )}
    </AnimatedCard>
  );
};

// Calendar variant styles — compact list card for appointments view
const calendarStyles = StyleSheet.create({
  appointmentItem: {
    width: '100%',
    marginHorizontal: 0,
    marginVertical: 0,
    borderRadius: 0,
    paddingVertical: 12,
    paddingHorizontal: APPOINTMENT_LIST_HORIZONTAL_PADDING,
    overflow: 'hidden',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: DesignSystem.colors.calendarHairline,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: APPOINTMENT_LIST_COLUMN_GAP,
  },
  timeColumn: {
    width: APPOINTMENT_LIST_TIME_COLUMN_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: DesignSystem.colors.calendarHairline,
    paddingRight: APPOINTMENT_LIST_TIME_COLUMN_PADDING_RIGHT,
  },
  timePrimary: {
    fontSize: 13,
    fontWeight: '600',
    color: DesignSystem.colors.calendarTitle,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  timeSecondary: {
    fontSize: 11,
    color: DesignSystem.colors.calendarSecondary,
    fontFamily: 'NotoNaskhArabic_400Regular',
    textAlign: 'center',
    writingDirection: 'rtl',
    marginTop: 2,
  },
  detailsColumn: {
    flex: 1,
    minWidth: 0,
    gap: 6,
    justifyContent: 'center',
  },
  titleBlock: {
    width: '100%',
    minWidth: 0,
    alignItems: 'flex-end',
  },
  clientNameRow: {
    alignSelf: 'flex-end',
    maxWidth: '100%',
  },
  appointmentTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: DesignSystem.colors.calendarTitle,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  appointmentServiceName: {
    flex: 1,
    flexShrink: 1,
    fontSize: 12,
    color: DesignSystem.colors.calendarSecondary,
    fontFamily: 'NotoNaskhArabic_400Regular',
    textAlign: 'right',
    writingDirection: 'rtl',
    paddingEnd: CALENDAR_AVATAR_SIZE + CALENDAR_AVATAR_GAP,
  },
  serviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    width: '100%',
    minWidth: 0,
    marginTop: 2,
  },
  serviceRowSpacer: {
    flexShrink: 0,
  },
  actionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  metaIconButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: DesignSystem.colors.calendarHairline,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  metaIconButtonPending: {
    borderColor: 'rgba(255, 152, 0, 0.45)',
  },
  pendingDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#FF9800',
    borderWidth: 1,
    borderColor: '#fff',
  },
  iconButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(152, 132, 180, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  unreadBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    backgroundColor: '#E53935',
    minWidth: 14,
    height: 14,
    borderRadius: 7,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#fff',
  },
  unreadBadgeText: {
    color: '#fff',
    fontSize: 8,
    fontWeight: '700',
  },
  appointmentNotes: {
    fontSize: 11,
    color: DesignSystem.colors.calendarSecondary,
    fontFamily: 'NotoNaskhArabic_400Regular',
    textAlign: 'right',
    writingDirection: 'rtl',
    fontStyle: 'italic',
    opacity: 0.9,
  },
});

// Home variant styles
const homeStyles = StyleSheet.create({
  appointmentItem: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000000',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 16,
    elevation: 3,
  },
  appointmentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  appointmentTitle: {
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 16,
    color: '#333333',
    marginBottom: 4,
  },
  appointmentServiceName: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 13,
    color: '#666',
  },
  appointmentServiceTypeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginLeft: 8,
  },
  appointmentServiceTypeBadgeText: {
    fontFamily: 'NotoNaskhArabic_500Medium',
    fontSize: 11,
    color: '#fff',
  },
  appointmentStatusSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  appointmentStatusLabel: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 13,
    color: '#666',
  },
  appointmentStatusBadgeLarge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  appointmentStatusBadgeLargeText: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 13,
    color: '#fff',
  },
  appointmentDetailsCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  appointmentDetailCompactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  appointmentDetailCompactText: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 12,
    color: '#666',
  },
  appointmentActionsCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginLeft: 'auto',
  },
  appointmentChatButtonCompact: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
  },
  appointmentMapsButtonCompact: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
  },
  appointmentFinalPriceButtonCompact: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(152, 132, 180, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  appointmentFinalPriceButtonPending: {
    backgroundColor: 'rgba(255, 152, 0, 0.12)',
  },
  appointmentNotesContainer: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  appointmentNotes: {
    fontSize: 13,
    color: '#666',
    fontFamily: 'NotoNaskhArabic_400Regular',
  },
});
