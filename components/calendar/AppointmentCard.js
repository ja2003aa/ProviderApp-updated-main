"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppointmentCard = void 0;
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
const vector_icons_1 = require("@expo/vector-icons");
const expo_router_1 = require("expo-router");
const AnimatedCard_1 = require("../ui/AnimatedCard");
const bookingStatusGuards_1 = require("../../lib/calendar/bookingStatusGuards");
const providerBookingChatAccess_1 = require("../../lib/chat/providerBookingChatAccess");
const usePermissions_1 = require("../../hooks/usePermissions");
const designSystem_1 = require("../../utils/designSystem");
const ChatNotificationContext_1 = require("../../context/ChatNotificationContext");
// Helper to get time string from Date in Arabic
const getTimeString = (date) => {
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const period = hours >= 12 ? 'م' : 'ص';
    const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
    if (minutes === 0) {
        return `${displayHours} ${period}`;
    }
    else {
        return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
    }
};
// Helper to format time range
const formatTimeRange = (start, end) => {
    const startTime = getTimeString(start);
    const endTime = getTimeString(end);
    return `${startTime} - ${endTime}`;
};
// Helper to format date (simplified version - can be customized via props)
const formatEventDate = (date) => {
    const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    const monthNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    const dayName = dayNames[date.getDay()];
    const day = date.getDate();
    const month = monthNames[date.getMonth()];
    return `${dayName} ${day} ${month}`;
};
// Helper to get status text
const getStatusText = (status) => {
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
const getStatusColor = (status) => {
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
const AppointmentCard = ({ event, employeeName, canUpdateStatus = false, onPress, onStatusPress, formatDate = formatEventDate, variant = 'calendar', }) => {
    const router = (0, expo_router_1.useRouter)();
    const { isAdmin } = (0, usePermissions_1.usePermissions)();
    const { unreadMap } = (0, ChatNotificationContext_1.useChatNotifications)();
    const showChatButton = (0, providerBookingChatAccess_1.canAdminOpenBookingChat)(event, isAdmin);
    const bookingId = event.bookingDocumentId || event.id;
    const unreadCount = unreadMap[bookingId] || 0;
    const handleChatPress = () => {
        const bookingId = event.bookingDocumentId;
        if (!bookingId) {
            react_native_1.Alert.alert('تنبيه', 'هذا الموعد غير مربوط بحجز من التطبيق — لا يمكن فتح المحادثة.');
            return;
        }
        router.push((0, providerBookingChatAccess_1.bookingChatPath)(bookingId));
    };
    const handleServiceTypePress = async () => {
        if (event.serviceType !== 'home')
            return;
        try {
            let url = null;
            if (event.clientCoordinates) {
                const { latitude, longitude } = event.clientCoordinates;
                url = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
            }
            else if (event.clientDistrict) {
                const encodedAddress = encodeURIComponent(event.clientDistrict);
                url = `https://www.google.com/maps/search/?api=1&query=${encodedAddress}`;
            }
            if (!url) {
                react_native_1.Alert.alert('تنبيه', 'لا يوجد موقع مسجل لهذا الحجز');
                return;
            }
            const canOpen = await react_native_1.Linking.canOpenURL(url);
            if (canOpen) {
                await react_native_1.Linking.openURL(url);
            }
            else {
                react_native_1.Alert.alert('خطأ', 'لا يمكن فتح خرائط Google');
            }
        }
        catch (error) {
            console.error('Error opening Google Maps:', error);
            react_native_1.Alert.alert('خطأ', 'حدث خطأ أثناء فتح خرائط Google');
        }
    };
    const handleMapsPress = async () => {
        try {
            let url = null;
            if (event.clientCoordinates) {
                const { latitude, longitude } = event.clientCoordinates;
                url = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
            }
            else if (event.clientDistrict) {
                const encodedAddress = encodeURIComponent(event.clientDistrict || '');
                url = `https://www.google.com/maps/search/?api=1&query=${encodedAddress}`;
            }
            if (!url) {
                react_native_1.Alert.alert('تنبيه', 'لا يوجد موقع مسجل لهذا الحجز');
                return;
            }
            const canOpen = await react_native_1.Linking.canOpenURL(url);
            if (canOpen) {
                await react_native_1.Linking.openURL(url);
            }
            else {
                react_native_1.Alert.alert('خطأ', 'لا يمكن فتح خرائط Google');
            }
        }
        catch (error) {
            console.error('Error opening Google Maps:', error);
            react_native_1.Alert.alert('خطأ', 'حدث خطأ أثناء فتح خرائط Google');
        }
    };
    const statusChangeAllowed = (0, bookingStatusGuards_1.canOpenBookingStatusModal)(event.bookingStatus, canUpdateStatus);
    const handleStatusPress = () => {
        if (!canUpdateStatus) {
            react_native_1.Alert.alert('غير متاح', 'ليس لديك صلاحية لتغيير الحالة');
            return;
        }
        if (!statusChangeAllowed) {
            react_native_1.Alert.alert('غير متاح', (0, bookingStatusGuards_1.bookingStatusChangeLockedMessage)(event.bookingStatus));
            return;
        }
        const now = new Date();
        const appointmentStart = new Date(event.start);
        const isFuture = appointmentStart > now;
        if (isFuture) {
            react_native_1.Alert.alert('غير متاح', 'لا يمكن تعديل الحالة قبل تاريخ ووقت الموعد المحدد', [{ text: 'موافق', style: 'default' }]);
            return;
        }
        if (onStatusPress) {
            onStatusPress(event);
        }
    };
    const styles = variant === 'home' ? homeStyles : calendarStyles;
    const statusColor = getStatusColor(event.bookingStatus);
    const statusText = getStatusText(event.bookingStatus);
    return (<AnimatedCard_1.AnimatedCard style={styles.appointmentItem} onPress={() => onPress?.(event)}>
      {/* Header: Client Name and Service Type Badge */}
      <react_native_1.View style={styles.appointmentHeader}>
        <react_native_1.View style={{ flex: 1 }}>
          <react_native_1.Text style={styles.appointmentTitle} numberOfLines={1}>
            {event.clientName || 'عميلة غير معروفة'}
          </react_native_1.Text>
          {event.serviceName && (<react_native_1.Text style={styles.appointmentServiceName} numberOfLines={1}>
              {event.serviceName}
            </react_native_1.Text>)}
        </react_native_1.View>
        {/* Service Type Badge */}
        {event.serviceType && (<react_native_1.TouchableOpacity activeOpacity={event.serviceType === 'home' ? 0.7 : 1} onPress={handleServiceTypePress}>
            <react_native_1.View style={[
                styles.appointmentServiceTypeBadge,
            ]}>
              <vector_icons_1.Ionicons name={event.serviceType === 'home' ? 'business'
                : event.serviceType === 'location' ? 'location'
                    : 'business'} size={12} color="#666" style={{ marginLeft: 4 }}/>
              <react_native_1.Text style={[styles.appointmentServiceTypeBadgeText, { color: '#666' }]}>
                {event.serviceType === 'home' ? 'في الاستوديو'
                : event.serviceType === 'location' ? 'موقع'
                    : 'كلاهما'}
              </react_native_1.Text>
            </react_native_1.View>
          </react_native_1.TouchableOpacity>)}
      </react_native_1.View>
      
      {/* Status Section */}
      <react_native_1.View style={styles.appointmentStatusSection}>
        <react_native_1.Text style={styles.appointmentStatusLabel}>الحالة</react_native_1.Text>
        {event.bookingStatus && (statusChangeAllowed ? (<react_native_1.TouchableOpacity style={[
                styles.appointmentStatusBadgeLarge,
                { backgroundColor: statusColor },
            ]} onPress={handleStatusPress} activeOpacity={0.7}>
              <react_native_1.Text style={styles.appointmentStatusBadgeLargeText}>
                {statusText}
              </react_native_1.Text>
              <vector_icons_1.Ionicons name="chevron-down" size={18} color="#fff" style={{ marginRight: 6 }}/>
            </react_native_1.TouchableOpacity>) : (<react_native_1.View style={[
                styles.appointmentStatusBadgeLarge,
                { backgroundColor: statusColor },
            ]}>
              <react_native_1.Text style={styles.appointmentStatusBadgeLargeText}>
                {statusText}
              </react_native_1.Text>
            </react_native_1.View>))}
      </react_native_1.View>
      
      {/* Compact Details Row */}
      <react_native_1.View style={styles.appointmentDetailsCompact}>
        {/* Date */}
        <react_native_1.View style={styles.appointmentDetailCompactItem}>
          <vector_icons_1.Ionicons name="calendar-outline" size={14} color="#666"/>
          <react_native_1.Text style={styles.appointmentDetailCompactText} numberOfLines={1}>
            {formatDate(event.start)}
          </react_native_1.Text>
        </react_native_1.View>
        
        {/* Time */}
        <react_native_1.View style={styles.appointmentDetailCompactItem}>
          <vector_icons_1.Ionicons name="time-outline" size={14} color="#666"/>
          <react_native_1.Text style={styles.appointmentDetailCompactText} numberOfLines={1}>
            {formatTimeRange(event.start, event.end)}
          </react_native_1.Text>
        </react_native_1.View>
        
        {/* Employee */}
        {employeeName && (<react_native_1.View style={styles.appointmentDetailCompactItem}>
            <vector_icons_1.Ionicons name="person-outline" size={14} color="#666"/>
            <react_native_1.Text style={styles.appointmentDetailCompactText} numberOfLines={1}>
              {employeeName}
            </react_native_1.Text>
          </react_native_1.View>)}
        
        {/* Action Buttons */}
        <react_native_1.View style={styles.appointmentActionsCompact}>
          {showChatButton ? (<react_native_1.TouchableOpacity style={styles.appointmentChatButtonCompact} onPress={(e) => {
                e.stopPropagation();
                handleChatPress();
            }} activeOpacity={0.7} accessibilityLabel="محادثة العميلة">
              <vector_icons_1.Ionicons name="chatbubble-ellipses-outline" size={22} color={designSystem_1.DesignSystem.colors.primary}/>
              {unreadCount > 0 && (<react_native_1.View style={{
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
                  <react_native_1.Text style={{ color: 'white', fontSize: 9, fontWeight: 'bold' }}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </react_native_1.Text>
                </react_native_1.View>)}
            </react_native_1.TouchableOpacity>) : null}
          
          {/* Maps Button for Home Service */}
          {event.serviceType === 'home' && (event.clientCoordinates || event.clientDistrict) && (<react_native_1.TouchableOpacity style={styles.appointmentMapsButtonCompact} onPress={(e) => {
                e.stopPropagation();
                handleMapsPress();
            }} activeOpacity={0.7}>
              <vector_icons_1.Ionicons name="location" size={16} color="#fff"/>
            </react_native_1.TouchableOpacity>)}
        </react_native_1.View>
      </react_native_1.View>
      
      {/* Notes */}
      {event.notes && (<react_native_1.View style={styles.appointmentNotesContainer}>
          <react_native_1.Text style={styles.appointmentNotes} numberOfLines={2}>{event.notes}</react_native_1.Text>
        </react_native_1.View>)}
    </AnimatedCard_1.AnimatedCard>);
};
exports.AppointmentCard = AppointmentCard;
// Calendar variant styles
const calendarStyles = react_native_1.StyleSheet.create({
    appointmentItem: {
        backgroundColor: designSystem_1.DesignSystem.colors.surface,
        padding: 16,
        marginVertical: 4,
        marginHorizontal: 8,
        borderRadius: 12,
        ...designSystem_1.DesignSystem.surfaces.appointmentCard,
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
const homeStyles = react_native_1.StyleSheet.create({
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
