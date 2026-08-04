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
exports.default = VacationsScreen;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const vector_icons_1 = require("@expo/vector-icons");
const time_1 = require("../../lib/time");
const offPeriodsHelpers_1 = require("../../lib/calendar/offPeriodsHelpers");
const date_fns_1 = require("date-fns");
const locale_1 = require("date-fns/locale");
const designSystem_1 = require("../../utils/designSystem");
const setupRTL_1 = require("../../lib/setupRTL");
if (react_native_1.Platform.OS === 'android' && react_native_1.UIManager.setLayoutAnimationEnabledExperimental) {
    react_native_1.UIManager.setLayoutAnimationEnabledExperimental(true);
}
const DS = designSystem_1.DesignSystem.colors;
const ACCENT = DS.primary;
const CARD_BORDER = '#eceaf3';
const SUBTLE_FILL = 'rgba(152, 132, 180, 0.08)';
/** صف أسهم الشهر LTR حتى لا تنعكس الأيقونات تحت forceRTL */
const CALENDAR_LTR = { direction: 'ltr' };
const WEEKDAY_LABELS = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'];
/** Group individual date OffPeriods into contiguous ranges for display */
function groupPeriodsIntoRanges(periods) {
    const dateSet = (0, offPeriodsHelpers_1.expandOffPeriodsToDateSet)(periods);
    const sorted = Array.from(dateSet).sort();
    if (sorted.length === 0)
        return [];
    const ranges = [];
    let rangeStart = sorted[0];
    let prev = sorted[0];
    for (let i = 1; i < sorted.length; i++) {
        const prevDate = new Date(prev + 'T12:00:00');
        const currDate = new Date(sorted[i] + 'T12:00:00');
        const diffMs = currDate.getTime() - prevDate.getTime();
        const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
        if (diffDays === 1) {
            prev = sorted[i];
        }
        else {
            const days = (0, date_fns_1.differenceInDays)(new Date(prev + 'T12:00:00'), new Date(rangeStart + 'T12:00:00')) + 1;
            ranges.push({ startDate: rangeStart, endDate: prev, days });
            rangeStart = sorted[i];
            prev = sorted[i];
        }
    }
    // Push last range
    const days = (0, date_fns_1.differenceInDays)(new Date(prev + 'T12:00:00'), new Date(rangeStart + 'T12:00:00')) + 1;
    ranges.push({ startDate: rangeStart, endDate: prev, days });
    return ranges;
}
/** Remove an entire range from offPeriods */
function removeRange(periods, startDate, endDate) {
    const dateSet = (0, offPeriodsHelpers_1.expandOffPeriodsToDateSet)(periods);
    const rangeStart = new Date(startDate + 'T12:00:00');
    const rangeEnd = new Date(endDate + 'T12:00:00');
    for (let d = new Date(rangeStart); d <= rangeEnd; d.setDate(d.getDate() + 1)) {
        const ymd = (0, time_1.toLocalISODate)(d);
        dateSet.delete(ymd);
    }
    return Array.from(dateSet)
        .sort()
        .map((date) => ({ date }));
}
function VacationsScreen({ offPeriods, onOffPeriodsChange, onSave, onBack, }) {
    const [currentMonth, setCurrentMonth] = (0, react_1.useState)(new Date());
    const [showCalendar, setShowCalendar] = (0, react_1.useState)(false);
    // Range selection state
    const [rangeStart, setRangeStart] = (0, react_1.useState)(null);
    const [rangeEnd, setRangeEnd] = (0, react_1.useState)(null);
    const vacationDates = (0, react_1.useMemo)(() => (0, offPeriodsHelpers_1.expandOffPeriodsToDateSet)(offPeriods), [offPeriods]);
    const groupedRanges = (0, react_1.useMemo)(() => groupPeriodsIntoRanges(offPeriods), [offPeriods]);
    /** Handle calendar day tap for range selection */
    const handleDayPress = (date) => {
        const iso = (0, time_1.toLocalISODate)(date);
        if (!rangeStart) {
            // First tap → set start
            setRangeStart(iso);
            setRangeEnd(null);
        }
        else if (!rangeEnd) {
            // Second tap → set end (or same day for single-day vacation)
            if (iso < rangeStart) {
                // User tapped a date before start → swap
                setRangeEnd(rangeStart);
                setRangeStart(iso);
            }
            else {
                setRangeEnd(iso);
            }
        }
        else {
            // Both set → restart
            setRangeStart(iso);
            setRangeEnd(null);
        }
    };
    /** Add the selected range as vacation */
    const confirmRange = () => {
        if (!rangeStart)
            return;
        const end = rangeEnd || rangeStart; // single day if no end
        const updated = (0, offPeriodsHelpers_1.addOffPeriodRange)(offPeriods, rangeStart, end);
        onOffPeriodsChange(updated);
        setRangeStart(null);
        setRangeEnd(null);
        react_native_1.LayoutAnimation.configureNext(react_native_1.LayoutAnimation.Presets.easeInEaseOut);
    };
    /** Remove an entire vacation range */
    const handleRemoveRange = (startDate, endDate) => {
        react_native_1.LayoutAnimation.configureNext(react_native_1.LayoutAnimation.Presets.easeInEaseOut);
        const updated = removeRange(offPeriods, startDate, endDate);
        onOffPeriodsChange(updated);
    };
    /** Check if a date is in the selection range */
    const isInSelectionRange = (iso) => {
        if (!rangeStart)
            return null;
        if (iso === rangeStart && !rangeEnd)
            return 'start';
        if (!rangeEnd)
            return null;
        const start = rangeStart < rangeEnd ? rangeStart : rangeEnd;
        const end = rangeStart < rangeEnd ? rangeEnd : rangeStart;
        if (iso === start)
            return 'start';
        if (iso === end)
            return 'end';
        if (iso > start && iso < end)
            return 'mid';
        return null;
    };
    /** Count days in current selection */
    const selectionDayCount = () => {
        if (!rangeStart)
            return 0;
        if (!rangeEnd)
            return 1;
        return (0, date_fns_1.differenceInDays)(new Date((rangeEnd > rangeStart ? rangeEnd : rangeStart) + 'T12:00:00'), new Date((rangeEnd > rangeStart ? rangeStart : rangeEnd) + 'T12:00:00')) + 1;
    };
    /** Render the calendar grid */
    const renderCalendar = () => {
        const monthStart = (0, date_fns_1.startOfMonth)(currentMonth);
        const monthEnd = (0, date_fns_1.endOfMonth)(currentMonth);
        const calendarStart = (0, date_fns_1.startOfWeek)(monthStart, { weekStartsOn: 0 });
        const calendarEnd = (0, date_fns_1.endOfWeek)(monthEnd, { weekStartsOn: 0 });
        const days = (0, date_fns_1.eachDayOfInterval)({ start: calendarStart, end: calendarEnd });
        return (<react_native_1.View style={styles.calendarContainer}>
        {/* Calendar Header — LTR حتى يكون ← للشهر السابق و→ للتالي */}
        <react_native_1.View style={[styles.calendarHeader, CALENDAR_LTR]}>
          <react_native_1.TouchableOpacity onPress={() => setCurrentMonth((0, date_fns_1.subMonths)(currentMonth, 1))} hitSlop={10} accessibilityLabel="الشهر السابق">
            <vector_icons_1.Ionicons name="chevron-back" size={22} color={DS.textPrimary}/>
          </react_native_1.TouchableOpacity>
          <react_native_1.Text style={styles.calendarMonthText}>
            {(0, date_fns_1.format)(currentMonth, 'MMMM yyyy', { locale: locale_1.ar })}
          </react_native_1.Text>
          <react_native_1.TouchableOpacity onPress={() => setCurrentMonth((0, date_fns_1.addMonths)(currentMonth, 1))} hitSlop={10} accessibilityLabel="الشهر التالي">
            <vector_icons_1.Ionicons name="chevron-forward" size={22} color={DS.textPrimary}/>
          </react_native_1.TouchableOpacity>
        </react_native_1.View>

        {/* Weekday labels */}
        <react_native_1.View style={styles.weekdayRow}>
          {WEEKDAY_LABELS.map((label, idx) => (<react_native_1.View key={idx} style={styles.weekdayCell}>
              <react_native_1.Text style={styles.weekdayLabel}>{label}</react_native_1.Text>
            </react_native_1.View>))}
        </react_native_1.View>

        {/* Calendar days */}
        <react_native_1.View style={styles.calendarGrid}>
          {days.map((date, idx) => {
                const iso = (0, time_1.toLocalISODate)(date);
                const isVacation = vacationDates.has(iso);
                const isCurrentMonth = (0, date_fns_1.isSameMonth)(date, currentMonth);
                const isTodayDate = (0, date_fns_1.isToday)(date);
                const isPastDate = (0, date_fns_1.isBefore)((0, date_fns_1.startOfDay)(date), (0, date_fns_1.startOfDay)(new Date()));
                const selectionState = isInSelectionRange(iso);
                return (<react_native_1.TouchableOpacity key={idx} style={[
                        styles.calendarDay,
                        !isCurrentMonth && styles.calendarDayOtherMonth,
                        isVacation && !selectionState && styles.calendarDayVacation,
                        isTodayDate && styles.calendarDayToday,
                        selectionState === 'start' && styles.calendarDayRangeStart,
                        selectionState === 'end' && styles.calendarDayRangeEnd,
                        selectionState === 'mid' && styles.calendarDayRangeMid,
                        isPastDate && { opacity: 0.2 },
                    ]} onPress={() => {
                        if (!isPastDate)
                            handleDayPress(date);
                    }} activeOpacity={isPastDate ? 1 : 0.6}>
                <react_native_1.Text style={[
                        styles.calendarDayText,
                        !isCurrentMonth && styles.calendarDayTextOther,
                        isVacation && !selectionState && styles.calendarDayTextVacation,
                        isTodayDate && styles.calendarDayTextToday,
                        (selectionState === 'start' || selectionState === 'end') &&
                            styles.calendarDayTextSelected,
                    ]}>
                  {(0, date_fns_1.format)(date, 'd')}
                </react_native_1.Text>
              </react_native_1.TouchableOpacity>);
            })}
        </react_native_1.View>

        {/* Selection hint */}
        <react_native_1.Text style={styles.calendarHint}>
          {!rangeStart
                ? 'اضغطي على يوم البداية'
                : !rangeEnd
                    ? 'الآن اضغطي على يوم النهاية (أو نفس اليوم لإجازة يوم واحد)'
                    : `تم تحديد ${selectionDayCount()} ${selectionDayCount() === 1 ? 'يوم' : 'أيام'}`}
        </react_native_1.Text>

        {/* Confirm button */}
        {rangeStart && (<react_native_1.View style={styles.calendarActions}>
            <react_native_1.TouchableOpacity onPress={() => {
                    setRangeStart(null);
                    setRangeEnd(null);
                }} style={styles.cancelRangeBtn}>
              <react_native_1.Text style={styles.cancelRangeText}>إلغاء</react_native_1.Text>
            </react_native_1.TouchableOpacity>
            <react_native_1.TouchableOpacity onPress={confirmRange} style={styles.confirmRangeBtn}>
              <react_native_1.Text style={styles.confirmRangeText}>
                إضافة {rangeEnd ? '' : 'يوم '}الإجازة
              </react_native_1.Text>
            </react_native_1.TouchableOpacity>
          </react_native_1.View>)}
      </react_native_1.View>);
    };
    /** Format a range for display */
    const formatRange = (startDate, endDate, days) => {
        const start = new Date(startDate + 'T12:00:00');
        const end = new Date(endDate + 'T12:00:00');
        if (days === 1) {
            return (0, date_fns_1.format)(start, 'EEEE، d MMMM yyyy', { locale: locale_1.ar });
        }
        return `${(0, date_fns_1.format)(start, 'd MMMM', { locale: locale_1.ar })} — ${(0, date_fns_1.format)(end, 'd MMMM yyyy', { locale: locale_1.ar })}`;
    };
    const dayCountLabel = (days) => {
        if (days === 1)
            return 'يوم واحد';
        if (days === 2)
            return 'يومين';
        if (days >= 3 && days <= 10)
            return `${days} أيام`;
        return `${days} يوم`;
    };
    return (<react_native_1.ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      {/* Header */}
      <react_native_1.View style={styles.header}>
        <react_native_1.TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
          <vector_icons_1.Ionicons name="arrow-forward" size={22} color={DS.textPrimary}/>
        </react_native_1.TouchableOpacity>
        <react_native_1.Text style={styles.title}>الإجازات</react_native_1.Text>
        <react_native_1.View style={{ width: 36 }}/>
      </react_native_1.View>

      {/* Add Vacation Button */}
      <react_native_1.TouchableOpacity onPress={() => {
            react_native_1.LayoutAnimation.configureNext(react_native_1.LayoutAnimation.Presets.easeInEaseOut);
            setShowCalendar(!showCalendar);
            if (showCalendar) {
                setRangeStart(null);
                setRangeEnd(null);
            }
        }} style={[styles.addBtn, showCalendar && styles.addBtnActive]} activeOpacity={0.7}>
        <vector_icons_1.Ionicons name={showCalendar ? 'close-circle-outline' : 'add-circle-outline'} size={22} color={showCalendar ? DS.textSecondary : ACCENT}/>
        <react_native_1.Text style={[styles.addBtnText, showCalendar && styles.addBtnTextActive]}>
          {showCalendar ? 'إغلاق التقويم' : 'إضافة إجازة'}
        </react_native_1.Text>
      </react_native_1.TouchableOpacity>

      {/* Calendar — shown when adding */}
      {showCalendar && renderCalendar()}

      {/* Vacation Ranges */}
      {groupedRanges.length > 0 ? (<react_native_1.View style={styles.rangesSection}>
          <react_native_1.Text style={styles.rangesTitle}>
            الإجازات المحفوظة ({groupedRanges.length})
          </react_native_1.Text>
          {groupedRanges.map((range, idx) => (<react_native_1.View key={idx} style={styles.rangeCard}>
              <react_native_1.View style={styles.rangeCardContent}>
                <react_native_1.View style={styles.rangeIconWrap}>
                  <vector_icons_1.Ionicons name="sunny-outline" size={20} color={ACCENT}/>
                </react_native_1.View>
                <react_native_1.View style={styles.rangeTextWrap}>
                  <react_native_1.Text style={styles.rangeTitle}>{formatRange(range.startDate, range.endDate, range.days)}</react_native_1.Text>
                  <react_native_1.Text style={styles.rangeSubtitle}>{dayCountLabel(range.days)}</react_native_1.Text>
                </react_native_1.View>
              </react_native_1.View>
              <react_native_1.TouchableOpacity onPress={() => handleRemoveRange(range.startDate, range.endDate)} style={styles.rangeDeleteBtn} accessibilityLabel="حذف الإجازة">
                <vector_icons_1.Ionicons name="trash-outline" size={18} color={DS.error}/>
              </react_native_1.TouchableOpacity>
            </react_native_1.View>))}
        </react_native_1.View>) : (<react_native_1.View style={styles.emptySection}>
          <vector_icons_1.Ionicons name="calendar-outline" size={40} color="#ddd"/>
          <react_native_1.Text style={styles.emptyText}>لا توجد إجازات محددة</react_native_1.Text>
          <react_native_1.Text style={styles.emptyHint}>اضغطي "إضافة إجازة" لتحديد أيام الإجازة</react_native_1.Text>
        </react_native_1.View>)}

      {/* Footer */}
      <react_native_1.View style={styles.footer}>
        <react_native_1.TouchableOpacity style={styles.saveBtn} onPress={() => {
            if (rangeStart) {
                // Auto-confirm pending selection
                const end = rangeEnd || rangeStart;
                const updated = (0, offPeriodsHelpers_1.addOffPeriodRange)(offPeriods, rangeStart, end);
                onOffPeriodsChange(updated);
                setRangeStart(null);
                setRangeEnd(null);
                // Wait for state to propagate before saving
                setTimeout(onSave, 100);
            }
            else {
                onSave();
            }
        }}>
          <react_native_1.Text style={styles.saveBtnText}>حفظ الإجازات</react_native_1.Text>
        </react_native_1.TouchableOpacity>
      </react_native_1.View>
    </react_native_1.ScrollView>);
}
const styles = react_native_1.StyleSheet.create({
    scroll: {
        flex: 1,
        backgroundColor: '#ffffff',
    },
    content: {
        padding: 16,
        paddingBottom: 40,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 16,
    },
    backBtn: {
        padding: 6,
        borderRadius: 8,
    },
    title: {
        fontSize: 20,
        fontWeight: '700',
        color: DS.textPrimary,
        ...setupRTL_1.Rtl.headerText,
    },
    /* ─── Add Button ─── */
    addBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 14,
        borderRadius: 14,
        borderWidth: 1.5,
        borderColor: 'rgba(152, 132, 180, 0.3)',
        borderStyle: 'dashed',
        backgroundColor: 'rgba(152, 132, 180, 0.04)',
        marginBottom: 16,
    },
    addBtnActive: {
        borderColor: CARD_BORDER,
        borderStyle: 'solid',
        backgroundColor: '#fafafa',
    },
    addBtnText: {
        fontSize: 15,
        fontWeight: '600',
        color: ACCENT,
        ...setupRTL_1.Rtl.text,
    },
    addBtnTextActive: {
        color: DS.textSecondary,
    },
    /* ─── Calendar ─── */
    calendarContainer: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 16,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: CARD_BORDER,
    },
    calendarHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 14,
    },
    calendarMonthText: {
        fontSize: 16,
        fontWeight: '600',
        color: DS.textPrimary,
        flex: 1,
        ...setupRTL_1.Rtl.textCenter,
    },
    weekdayRow: {
        flexDirection: 'row',
        marginBottom: 6,
    },
    weekdayCell: {
        flex: 1,
        alignItems: 'center',
        paddingVertical: 6,
    },
    weekdayLabel: {
        fontSize: 12,
        fontWeight: '600',
        color: DS.textSecondary,
    },
    calendarGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
    },
    calendarDay: {
        width: '14.28%',
        aspectRatio: 1,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 8,
    },
    calendarDayOtherMonth: {
        opacity: 0.3,
    },
    calendarDayVacation: {
        backgroundColor: 'rgba(152, 132, 180, 0.12)',
    },
    calendarDayToday: {
        borderWidth: 1,
        borderColor: CARD_BORDER,
    },
    calendarDayRangeStart: {
        backgroundColor: ACCENT,
        borderTopRightRadius: 8,
        borderBottomRightRadius: 8,
        borderTopLeftRadius: 0,
        borderBottomLeftRadius: 0,
    },
    calendarDayRangeEnd: {
        backgroundColor: ACCENT,
        borderTopLeftRadius: 8,
        borderBottomLeftRadius: 8,
        borderTopRightRadius: 0,
        borderBottomRightRadius: 0,
    },
    calendarDayRangeMid: {
        backgroundColor: 'rgba(152, 132, 180, 0.2)',
        borderRadius: 0,
    },
    calendarDayText: {
        fontSize: 14,
        color: DS.textPrimary,
        ...setupRTL_1.Rtl.textCenter,
    },
    calendarDayTextOther: {
        color: DS.textTertiary,
    },
    calendarDayTextVacation: {
        color: ACCENT,
        fontWeight: '600',
    },
    calendarDayTextToday: {
        color: DS.textPrimary,
        fontWeight: '700',
    },
    calendarDayTextSelected: {
        color: '#fff',
        fontWeight: '700',
    },
    calendarHint: {
        fontSize: 12,
        color: DS.textSecondary,
        marginTop: 12,
        ...setupRTL_1.Rtl.text,
    },
    calendarActions: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 12,
    },
    cancelRangeBtn: {
        flex: 1,
        paddingVertical: 10,
        borderRadius: 10,
        backgroundColor: '#f3f3f8',
        alignItems: 'center',
    },
    cancelRangeText: {
        fontSize: 14,
        color: DS.textSecondary,
        fontWeight: '500',
        ...setupRTL_1.Rtl.text,
    },
    confirmRangeBtn: {
        flex: 2,
        paddingVertical: 10,
        borderRadius: 10,
        backgroundColor: ACCENT,
        alignItems: 'center',
    },
    confirmRangeText: {
        fontSize: 14,
        color: '#fff',
        fontWeight: '600',
        ...setupRTL_1.Rtl.text,
    },
    /* ─── Ranges List ─── */
    rangesSection: {
        marginBottom: 8,
    },
    rangesTitle: {
        fontSize: 15,
        fontWeight: '600',
        color: DS.textPrimary,
        marginBottom: 10,
        ...setupRTL_1.Rtl.text,
    },
    rangeCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#fff',
        borderRadius: 14,
        borderWidth: 1,
        borderColor: CARD_BORDER,
        padding: 14,
        marginBottom: 8,
    },
    rangeCardContent: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
        gap: 12,
    },
    rangeIconWrap: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: SUBTLE_FILL,
        alignItems: 'center',
        justifyContent: 'center',
    },
    rangeTextWrap: {
        flex: 1,
    },
    rangeTitle: {
        fontSize: 14,
        fontWeight: '500',
        color: DS.textPrimary,
        ...setupRTL_1.Rtl.text,
    },
    rangeSubtitle: {
        fontSize: 12,
        color: DS.textSecondary,
        marginTop: 2,
        ...setupRTL_1.Rtl.text,
    },
    rangeDeleteBtn: {
        padding: 8,
        borderRadius: 8,
    },
    /* ─── Empty State ─── */
    emptySection: {
        alignItems: 'center',
        paddingVertical: 32,
        gap: 8,
    },
    emptyText: {
        fontSize: 15,
        color: DS.textSecondary,
        fontWeight: '500',
        ...setupRTL_1.Rtl.text,
    },
    emptyHint: {
        fontSize: 12,
        color: DS.textTertiary,
        ...setupRTL_1.Rtl.text,
    },
    /* ─── Save ─── */
    saveBtn: {
        marginTop: 12,
        backgroundColor: ACCENT,
        paddingVertical: 14,
        borderRadius: 14,
        alignItems: 'center',
        ...designSystem_1.DesignSystem.shadows.purple,
    },
    saveBtnText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
        ...setupRTL_1.Rtl.text,
    },
});
