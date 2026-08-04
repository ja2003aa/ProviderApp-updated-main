"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.MonthDayEventsModal = MonthDayEventsModal;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const vector_icons_1 = require("@expo/vector-icons");
const ui_1 = require("../../components/ui");
const designSystem_1 = require("../../utils/designSystem");
const manualBookingHelpers_1 = require("../../lib/calendar/manualBookingHelpers");
function MonthDayEventsModal({ visible, onClose, selectedDate, events, employees, providerServices, onPressEvent, }) {
    // Filter events for the selected date
    const dayEvents = (0, react_1.useMemo)(() => {
        if (!selectedDate)
            return [];
        const getLocalDateString = (d) => {
            const year = d.getFullYear();
            const month = d.getMonth();
            const day = d.getDate();
            return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        };
        const selectedDateStr = getLocalDateString(selectedDate);
        return events.filter(event => {
            const eventDateStr = getLocalDateString(new Date(event.start));
            return eventDateStr === selectedDateStr;
        }).sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
    }, [events, selectedDate]);
    if (!selectedDate)
        return null;
    return (<ui_1.GlassModal visible={visible} onClose={onClose} style={{ width: '90%', maxWidth: 450, maxHeight: '80%' }}>
      <react_native_1.View style={styles.modalContent}>
        {/* Header */}
        <react_native_1.View style={styles.header}>
          <react_native_1.Text style={styles.title}>
            مواعيد {selectedDate.toLocaleDateString('ar-SA-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' })}
          </react_native_1.Text>
          <react_native_1.TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <vector_icons_1.Ionicons name="close" size={24} color="#666"/>
          </react_native_1.TouchableOpacity>
        </react_native_1.View>

        {/* Content */}
        <react_native_1.ScrollView style={styles.scrollArea} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {dayEvents.length === 0 ? (<react_native_1.View style={styles.emptyState}>
              <vector_icons_1.Ionicons name="calendar-clear-outline" size={48} color="#ccc"/>
              <react_native_1.Text style={styles.emptyText}>لا توجد مواعيد مسجلة في هذا اليوم.</react_native_1.Text>
            </react_native_1.View>) : (dayEvents.map((event, index) => {
            const employee = employees.find(e => e.id === event.employeeId);
            const employeeName = employee?.name || 'غير محدد';
            const serviceName = event.serviceName || (0, manualBookingHelpers_1.getTypeName)(event.type, undefined, providerServices);
            return (<react_native_1.TouchableOpacity key={event.id || index} style={styles.eventCard} activeOpacity={0.7} onPress={() => {
                    onClose();
                    onPressEvent(event);
                }}>
                  <react_native_1.View style={styles.eventTimeBlock}>
                    <react_native_1.Text style={styles.eventTimeText}>{(0, manualBookingHelpers_1.getTimeString)(new Date(event.start))}</react_native_1.Text>
                    <react_native_1.Text style={styles.eventTimeSeparator}>إلى</react_native_1.Text>
                    <react_native_1.Text style={styles.eventTimeText}>{(0, manualBookingHelpers_1.getTimeString)(new Date(event.end))}</react_native_1.Text>
                  </react_native_1.View>
                  
                  <react_native_1.View style={styles.eventDetails}>
                    <react_native_1.Text style={styles.eventClientName} numberOfLines={1}>
                      {event.clientName || 'عميلة'}
                    </react_native_1.Text>
                    <react_native_1.Text style={styles.eventServiceName} numberOfLines={1}>
                      {serviceName}
                    </react_native_1.Text>
                    <react_native_1.View style={styles.employeeBadge}>
                      <vector_icons_1.Ionicons name="person-outline" size={12} color={designSystem_1.DesignSystem.colors.primary}/>
                      <react_native_1.Text style={styles.employeeName} numberOfLines={1}>{employeeName}</react_native_1.Text>
                    </react_native_1.View>
                  </react_native_1.View>
                  
                  <react_native_1.View style={styles.eventActions}>
                    <vector_icons_1.Ionicons name="chevron-back" size={20} color="#ccc"/>
                  </react_native_1.View>
                </react_native_1.TouchableOpacity>);
        }))}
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
    scrollArea: {
        maxHeight: '100%',
    },
    scrollContent: {
        paddingBottom: 16,
        gap: 12,
    },
    emptyState: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 40,
    },
    emptyText: {
        fontFamily: 'NotoNaskhArabic_400Regular',
        fontSize: 16,
        color: '#888',
        marginTop: 16,
    },
    eventCard: {
        flexDirection: 'row',
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 16,
        borderWidth: 1,
        borderColor: '#eee',
        alignItems: 'center',
        shadowColor: "#000000", shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2,
    },
    eventTimeBlock: {
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(152, 132, 180, 0.08)',
        borderRadius: 12,
        paddingVertical: 8,
        paddingHorizontal: 12,
        marginLeft: 0,
        marginRight: 16,
        minWidth: 80,
    },
    eventTimeText: {
        fontFamily: 'NotoNaskhArabic_600SemiBold',
        fontSize: 13,
        color: designSystem_1.DesignSystem.colors.primary,
    },
    eventTimeSeparator: {
        fontFamily: 'NotoNaskhArabic_400Regular',
        fontSize: 10,
        color: '#888',
        marginVertical: 2,
    },
    eventDetails: {
        flex: 1,
        alignItems: 'flex-start',
    },
    eventClientName: {
        fontFamily: 'NotoNaskhArabic_700Bold',
        fontSize: 16,
        color: '#333',
        marginBottom: 4,
        textAlign: 'left',
    },
    eventServiceName: {
        fontFamily: 'NotoNaskhArabic_400Regular',
        fontSize: 14,
        color: '#666',
        marginBottom: 8,
        textAlign: 'left',
    },
    employeeBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#f5f5f5',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
        gap: 4,
    },
    employeeName: {
        fontFamily: 'NotoNaskhArabic_500Medium',
        fontSize: 11,
        color: '#555',
    },
    eventActions: {
        marginLeft: 12,
        justifyContent: 'center',
    },
});
