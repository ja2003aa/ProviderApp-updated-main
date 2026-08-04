"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EventDetailsModal = EventDetailsModal;
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
const vector_icons_1 = require("@expo/vector-icons");
const ui_1 = require("../../components/ui");
const designSystem_1 = require("../../utils/designSystem");
const manualBookingHelpers_1 = require("../../lib/calendar/manualBookingHelpers");
const bookingStatusGuards_1 = require("../../lib/calendar/bookingStatusGuards");
const providerBookingChatAccess_1 = require("../../lib/chat/providerBookingChatAccess");
function EventDetailsModal({ visible, onClose, event, employees, providerServices, isAdmin, isExpert, currentEmployeeId, onStatusPress, onChatPress, onDeletePress, }) {
    if (!event)
        return null;
    const employee = employees.find(e => e.id === event.employeeId);
    const employeeName = employee?.name || 'غير معروفة';
    const serviceName = event.serviceName || (0, manualBookingHelpers_1.getTypeName)(event.type, undefined, providerServices);
    // Date and Time formatting
    const eventStart = new Date(event.start);
    const eventEnd = new Date(event.end);
    const dayName = eventStart.toLocaleDateString('ar-SA-u-nu-latn', { weekday: 'long' });
    const dayNumber = eventStart.getDate();
    const monthName = eventStart.toLocaleDateString('ar-SA-u-nu-latn', { month: 'long' });
    const eventDateStr = `${dayName} ${dayNumber} ${monthName}`;
    const formatTime = (d) => {
        let h = d.getHours();
        const m = d.getMinutes();
        const p = h >= 12 ? 'م' : 'ص';
        h = h % 12 || 12;
        return `${h}:${m.toString().padStart(2, '0')} ${p}`;
    };
    const timeRangeStr = `${formatTime(eventStart)} - ${formatTime(eventEnd)}`;
    // Permissions logic
    const eventEmpId = String(event.employeeId || '');
    const currentEmpId = String(currentEmployeeId || '');
    const canDelete = isAdmin || (isExpert && eventEmpId === currentEmpId && currentEmpId !== '');
    const showStatusBtn = (0, bookingStatusGuards_1.canOpenBookingStatusModal)(event.bookingStatus, canDelete);
    const showChatBtn = (0, providerBookingChatAccess_1.canAdminOpenBookingChat)(event, isAdmin);
    const showDeleteBtn = (0, bookingStatusGuards_1.canCancelOrDeleteBooking)(event.bookingStatus, canDelete);
    const showMapsBtn = event.serviceType === 'home' && (event.clientCoordinates || event.clientDistrict);
    const handleMapsPress = async () => {
        try {
            let url;
            if (event.clientCoordinates) {
                const { latitude, longitude } = event.clientCoordinates;
                url = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
            }
            else {
                const encodedAddress = encodeURIComponent(event.clientDistrict || '');
                url = `https://www.google.com/maps/search/?api=1&query=${encodedAddress}`;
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
    return (<ui_1.GlassModal visible={visible} onClose={onClose} style={{ width: '90%', maxWidth: 450, maxHeight: '85%' }}>
      <react_native_1.View style={styles.modalContent}>
        {/* Header */}
        <react_native_1.View style={styles.header}>
          <react_native_1.Text style={styles.title} numberOfLines={2}>تفاصيل الموعد</react_native_1.Text>
          <react_native_1.TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <vector_icons_1.Ionicons name="close" size={24} color="#666"/>
          </react_native_1.TouchableOpacity>
        </react_native_1.View>

        <react_native_1.ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
          {/* Main Info Card */}
          <react_native_1.View style={styles.card}>
            <react_native_1.Text style={styles.serviceName}>{serviceName}</react_native_1.Text>
            
            <react_native_1.View style={styles.infoRow}>
              <vector_icons_1.Ionicons name="calendar-outline" size={18} color={designSystem_1.DesignSystem.colors.primary}/>
              <react_native_1.Text style={styles.infoText}>{eventDateStr}</react_native_1.Text>
            </react_native_1.View>

            <react_native_1.View style={styles.infoRow}>
              <vector_icons_1.Ionicons name="time-outline" size={18} color={designSystem_1.DesignSystem.colors.primary}/>
              <react_native_1.Text style={styles.infoText}>{timeRangeStr}</react_native_1.Text>
            </react_native_1.View>

            <react_native_1.View style={styles.infoRow}>
              <vector_icons_1.Ionicons name="person-outline" size={18} color={designSystem_1.DesignSystem.colors.primary}/>
              <react_native_1.Text style={styles.infoText}>الخبيرة: {employeeName}</react_native_1.Text>
            </react_native_1.View>

            {event.serviceType === 'home' && (<react_native_1.View style={styles.infoRow}>
                <vector_icons_1.Ionicons name="business-outline" size={18} color={designSystem_1.DesignSystem.colors.primary}/>
                <react_native_1.Text style={styles.infoText}>نوع الخدمة: في الاستوديو</react_native_1.Text>
              </react_native_1.View>)}
            {event.serviceType === 'location' && (<react_native_1.View style={styles.infoRow}>
                <vector_icons_1.Ionicons name="business-outline" size={18} color={designSystem_1.DesignSystem.colors.primary}/>
                <react_native_1.Text style={styles.infoText}>نوع الخدمة: في الموقع</react_native_1.Text>
              </react_native_1.View>)}

            {event.clientName && (<react_native_1.View style={styles.infoRow}>
                <vector_icons_1.Ionicons name="person-circle-outline" size={18} color={designSystem_1.DesignSystem.colors.primary}/>
                <react_native_1.Text style={styles.infoText}>العميلة: {event.clientName}</react_native_1.Text>
              </react_native_1.View>)}
            
            {event.clientPhone && (<react_native_1.View style={styles.infoRow}>
                <vector_icons_1.Ionicons name="call-outline" size={18} color={designSystem_1.DesignSystem.colors.primary}/>
                <react_native_1.Text style={styles.infoText}>الجوال: {event.clientPhone}</react_native_1.Text>
              </react_native_1.View>)}

            {event.numberOfPeople && event.numberOfPeople > 1 ? (<react_native_1.View style={styles.infoRow}>
                <vector_icons_1.Ionicons name="people-outline" size={18} color={designSystem_1.DesignSystem.colors.primary}/>
                <react_native_1.Text style={styles.infoText}>عدد الأشخاص: {event.numberOfPeople}</react_native_1.Text>
              </react_native_1.View>) : null}

            {event.notes ? (<react_native_1.View style={styles.notesContainer}>
                <react_native_1.Text style={styles.notesTitle}>ملاحظات:</react_native_1.Text>
                <react_native_1.Text style={styles.notesText}>{event.notes}</react_native_1.Text>
              </react_native_1.View>) : null}
          </react_native_1.View>

          {/* Action Buttons */}
          <react_native_1.View style={styles.actionsContainer}>
            {showStatusBtn && (<react_native_1.TouchableOpacity style={[styles.actionButton, { backgroundColor: designSystem_1.DesignSystem.colors.primary }]} onPress={() => {
                onClose();
                onStatusPress(event);
            }} activeOpacity={0.8}>
                <vector_icons_1.Ionicons name="swap-vertical" size={20} color="#fff" style={{ marginRight: 8 }}/>
                <react_native_1.Text style={styles.actionButtonText}>تغيير الحالة</react_native_1.Text>
              </react_native_1.TouchableOpacity>)}

            {showChatBtn && (<react_native_1.TouchableOpacity style={[styles.actionButton, { backgroundColor: '#4CAF50' }]} onPress={() => {
                onClose();
                onChatPress(event);
            }} activeOpacity={0.8}>
                <vector_icons_1.Ionicons name="chatbubble-ellipses-outline" size={20} color="#fff" style={{ marginRight: 8 }}/>
                <react_native_1.Text style={styles.actionButtonText}>محادثة العميلة</react_native_1.Text>
              </react_native_1.TouchableOpacity>)}

            {showMapsBtn && (<react_native_1.TouchableOpacity style={[styles.actionButton, { backgroundColor: '#2196F3' }]} onPress={() => {
                onClose();
                handleMapsPress();
            }} activeOpacity={0.8}>
                <vector_icons_1.Ionicons name="map-outline" size={20} color="#fff" style={{ marginRight: 8 }}/>
                <react_native_1.Text style={styles.actionButtonText}>فتح في خرائط Google</react_native_1.Text>
              </react_native_1.TouchableOpacity>)}

            {showDeleteBtn && (<react_native_1.TouchableOpacity style={[styles.actionButton, { backgroundColor: '#F44336' }]} onPress={() => {
                onClose();
                onDeletePress(event);
            }} activeOpacity={0.8}>
                <vector_icons_1.Ionicons name="trash-outline" size={20} color="#fff" style={{ marginRight: 8 }}/>
                <react_native_1.Text style={styles.actionButtonText}>حذف الموعد</react_native_1.Text>
              </react_native_1.TouchableOpacity>)}
          </react_native_1.View>
        </react_native_1.ScrollView>
      </react_native_1.View>
    </ui_1.GlassModal>);
}
const styles = react_native_1.StyleSheet.create({
    modalContent: {
        padding: 24,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
        paddingBottom: 16,
    },
    title: {
        fontSize: 20,
        fontFamily: 'NotoNaskhArabic_700Bold',
        color: '#333',
        flex: 1,
        textAlign: 'left',
    },
    closeButton: {
        padding: 4,
        marginLeft: 12,
    },
    card: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 20,
        borderWidth: 1,
        borderColor: '#eee',
        shadowColor: "#000000", shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2,
        marginBottom: 24,
    },
    serviceName: {
        fontFamily: 'NotoNaskhArabic_700Bold',
        fontSize: 18,
        color: '#241b49',
        textAlign: 'left',
        marginBottom: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
        paddingBottom: 12,
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
    },
    infoText: {
        fontFamily: 'NotoNaskhArabic_500Medium',
        fontSize: 15,
        color: '#444',
        marginLeft: 10,
        flex: 1,
        textAlign: 'left',
    },
    notesContainer: {
        marginTop: 8,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: '#f0f0f0',
    },
    notesTitle: {
        fontFamily: 'NotoNaskhArabic_600SemiBold',
        fontSize: 14,
        color: '#333',
        marginBottom: 4,
        textAlign: 'left',
    },
    notesText: {
        fontFamily: 'NotoNaskhArabic_400Regular',
        fontSize: 14,
        color: '#666',
        textAlign: 'left',
        lineHeight: 22,
    },
    actionsContainer: {
        gap: 12,
    },
    actionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 14,
        borderRadius: 12,
        shadowColor: "#000000", shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2,
    },
    actionButtonText: {
        fontFamily: 'NotoNaskhArabic_600SemiBold',
        fontSize: 16,
        color: '#fff',
    },
});
