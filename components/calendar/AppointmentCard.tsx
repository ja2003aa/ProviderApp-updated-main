import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import type { CalendarEvent } from '../../types/calendar';
import {
  bookingStatusChangeLockedMessage,
  canOpenBookingStatusModal,
} from '../../lib/calendar/bookingStatusGuards';
import {
  bookingChatPath,
  canAdminOpenBookingChat,
} from '../../lib/chat/providerBookingChatAccess';
import { usePermissions } from '../../hooks/usePermissions';
import { DesignSystem } from '../../utils/designSystem';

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

// Helper to get status text
const getStatusText = (status?: string) => {
  switch (status) {
    case 'confirmed': return 'مؤكد';
    case 'in_progress': return 'قيد التنفيذ';
    case 'completed': return 'مكتمل';
    case 'no_show': return 'لم يحضر';
    case 'cancelled_by_user': return 'ملغي (عميلة)';
    case 'cancelled_by_provider': return 'ملغي (موظف)';
    default: return 'مؤكد';
  }
};

// Helper to get status color
const getStatusColor = (status?: string) => {
  switch (status) {
    case 'confirmed': return '#2196F3';
    case 'in_progress': return '#FF9800';
    case 'completed': return '#4CAF50';
    case 'no_show': return '#F44336';
    case 'cancelled_by_user':
    case 'cancelled_by_provider': return '#9E9E9E';
    default: return '#2196F3';
  }
};

export interface AppointmentCardProps {
  event: CalendarEvent;
  employeeName?: string;
  canUpdateStatus?: boolean;
  onPress?: (event: CalendarEvent) => void;
  onStatusPress?: (event: CalendarEvent) => void;
  formatDate?: (date: Date) => string;
  variant?: 'calendar' | 'home';
}

export const AppointmentCard: React.FC<AppointmentCardProps> = ({
  event,
  employeeName,
  canUpdateStatus = false,
  onPress,
  onStatusPress,
  formatDate = formatEventDate,
  variant = 'calendar',
}) => {
  const router = useRouter();
  const { isAdmin } = usePermissions();
  const showChatButton = canAdminOpenBookingChat(event, isAdmin);

  const handleChatPress = () => {
    const bookingId = event.bookingDocumentId;
    if (!bookingId) {
      Alert.alert('تنبيه', 'هذا الموعد غير مربوط بحجز من التطبيق — المحادثة متاحة للحجوزات المؤكدة فقط.');
      return;
    }
    router.push(bookingChatPath(bookingId) as never);
  };

  const handleServiceTypePress = async () => {
    if (event.serviceType !== 'home') return;
    
    try {
      let url: string | null = null;
      if (event.clientCoordinates) {
        const { latitude, longitude } = event.clientCoordinates;
        url = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
      } else if (event.clientDistrict) {
        const encodedAddress = encodeURIComponent(event.clientDistrict);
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

  const handleMapsPress = async () => {
    try {
      let url: string | null = null;
      if (event.clientCoordinates) {
        const { latitude, longitude } = event.clientCoordinates;
        url = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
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
      Alert.alert('غير متاح', 'ليس لديك صلاحية لتغيير الحالة');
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

  return (
    <TouchableOpacity 
      style={styles.appointmentItem}
      onPress={() => onPress?.(event)}
      activeOpacity={0.7}
    >
      {/* Header: Client Name and Service Type Badge */}
      <View style={styles.appointmentHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.appointmentTitle} numberOfLines={1}>
            {event.clientName || 'عميلة غير معروفة'}
          </Text>
          {event.serviceName && (
            <Text style={styles.appointmentServiceName} numberOfLines={1}>
              {event.serviceName}
            </Text>
          )}
        </View>
        {/* Service Type Badge */}
        {event.serviceType && (
          <TouchableOpacity
            activeOpacity={event.serviceType === 'home' ? 0.7 : 1}
            onPress={handleServiceTypePress}
          >
            <View style={[
              styles.appointmentServiceTypeBadge,
              event.serviceType === 'home' && { backgroundColor: '#4CAF50' },
              event.serviceType === 'location' && { backgroundColor: '#2196F3' },
              event.serviceType === 'both' && { backgroundColor: '#FF9800' },
            ]}>
              <Ionicons 
                name={
                  event.serviceType === 'home' ? 'home' 
                  : event.serviceType === 'location' ? 'location'
                  : 'business'
                } 
                size={12} 
                color="#fff" 
                style={{ marginLeft: 4 }}
              />
              <Text style={styles.appointmentServiceTypeBadgeText}>
                {event.serviceType === 'home' ? 'منزل' 
                 : event.serviceType === 'location' ? 'موقع'
                 : 'كلاهما'}
              </Text>
            </View>
          </TouchableOpacity>
        )}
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
              <Ionicons name="chatbubble-ellipses" size={16} color="#fff" />
            </TouchableOpacity>
          ) : null}
          
          {/* Maps Button for Home Service */}
          {event.serviceType === 'home' && (event.clientCoordinates || event.clientDistrict) && (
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
          )}
        </View>
      </View>
      
      {/* Notes */}
      {event.notes && (
        <View style={styles.appointmentNotesContainer}>
          <Text style={styles.appointmentNotes} numberOfLines={2}>{event.notes}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

// Calendar variant styles
const calendarStyles = StyleSheet.create({
  appointmentItem: {
    backgroundColor: DesignSystem.colors.background,
    padding: 16,
    marginVertical: 4,
    marginHorizontal: 8,
    borderRadius: 12,
    ...DesignSystem.surfaces.appointmentCard,
  },
  appointmentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
    gap: 8,
  },
  appointmentTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#241b49',
    flex: 1,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
  },
  appointmentServiceName: {
    fontSize: 14,
    color: '#666',
    fontFamily: 'NotoNaskhArabic_400Regular',
    marginTop: 4,
  },
  appointmentServiceTypeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    alignSelf: 'flex-start',
  },
  appointmentServiceTypeBadgeText: {
    fontSize: 12,
    color: '#fff',
    fontFamily: 'NotoNaskhArabic_500Medium',
    marginRight: 4,
  },
  appointmentStatusSection: {
    marginTop: 12,
    marginBottom: 8,
    gap: 6,
  },
  appointmentStatusLabel: {
    fontSize: 14,
    color: '#666',
    fontFamily: 'NotoNaskhArabic_500Medium',
    marginBottom: 4,
  },
  appointmentStatusBadgeLarge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    alignSelf: 'flex-start',
    minWidth: 120,
    justifyContent: 'center',
  },
  appointmentStatusBadgeLargeText: {
    fontSize: 15,
    color: '#fff',
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontWeight: '600',
  },
  appointmentDetailsCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 8,
    flexWrap: 'wrap',
    gap: 8,
  },
  appointmentDetailCompactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginRight: 8,
  },
  appointmentDetailCompactText: {
    fontSize: 13,
    color: '#666',
    fontFamily: 'NotoNaskhArabic_400Regular',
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
    backgroundColor: '#9884b4',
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

// Home variant styles
const homeStyles = StyleSheet.create({
  appointmentItem: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e8e8e8',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 2,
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
    color: '#241b49',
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
    backgroundColor: '#9884b4',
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
