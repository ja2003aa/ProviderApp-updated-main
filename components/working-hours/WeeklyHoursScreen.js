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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = WeeklyHoursScreen;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const datetimepicker_1 = __importDefault(require("@react-native-community/datetimepicker"));
const vector_icons_1 = require("@expo/vector-icons");
const time_1 = require("../../lib/time");
const designSystem_1 = require("../../utils/designSystem");
const setupRTL_1 = require("../../lib/setupRTL");
if (react_native_1.Platform.OS === 'android' && react_native_1.UIManager.setLayoutAnimationEnabledExperimental) {
    react_native_1.UIManager.setLayoutAnimationEnabledExperimental(true);
}
const DS = designSystem_1.DesignSystem.colors;
const ACCENT = DS.primary;
const CARD_BORDER = '#eceaf3';
const SUBTLE_FILL = 'rgba(152, 132, 180, 0.08)';
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const DAY_LABELS = {
    sun: 'الأحد',
    mon: 'الاثنين',
    tue: 'الثلاثاء',
    wed: 'الأربعاء',
    thu: 'الخميس',
    fri: 'الجمعة',
    sat: 'السبت',
};
/** Format minutes-after-midnight to HH:MM */
function formatTime(mins) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
function WeeklyHoursScreen({ weekly, timezone, onWeeklyChange, onSave, onBack, onCopyToAll, }) {
    const [expandedDay, setExpandedDay] = (0, react_1.useState)(null);
    const toggleExpand = (day) => {
        react_native_1.LayoutAnimation.configureNext(react_native_1.LayoutAnimation.Presets.easeInEaseOut);
        setExpandedDay(expandedDay === day ? null : day);
    };
    const isDayOff = (day) => (weekly[day] || []).length === 0;
    const toggleDayOff = (day) => {
        react_native_1.LayoutAnimation.configureNext(react_native_1.LayoutAnimation.Presets.easeInEaseOut);
        const copy = { ...weekly };
        if (copy[day] && copy[day].length > 0) {
            copy[day] = [];
        }
        else {
            copy[day] = [{ startMins: 9 * 60, endMins: 17 * 60 }];
        }
        onWeeklyChange(copy);
    };
    const addInterval = (day) => {
        const copy = { ...weekly };
        const prev = copy[day] || [];
        const lastEnd = prev.length > 0 ? prev[prev.length - 1].endMins : 9 * 60;
        const next = { startMins: lastEnd, endMins: Math.min(lastEnd + 60, 24 * 60) };
        copy[day] = [...prev, next];
        onWeeklyChange(copy);
    };
    const removeInterval = (day, idx) => {
        react_native_1.LayoutAnimation.configureNext(react_native_1.LayoutAnimation.Presets.easeInEaseOut);
        const copy = { ...weekly };
        copy[day] = (copy[day] || []).filter((_, i) => i !== idx);
        onWeeklyChange(copy);
    };
    const updateInterval = (day, idx, which, v) => {
        const copy = { ...weekly };
        copy[day] = copy[day].map((r, i) => (i === idx ? { ...r, [which]: (0, time_1.toMinutes)(v) } : r));
        onWeeklyChange(copy);
    };
    /** Summary text for a day's schedule */
    const daySummary = (day) => {
        const ranges = weekly[day] || [];
        if (ranges.length === 0)
            return 'إجازة';
        return ranges.map((r) => `${formatTime(r.startMins)} - ${formatTime(r.endMins)}`).join(' ، ');
    };
    return (<react_native_1.ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      {/* Header */}
      <react_native_1.View style={styles.header}>
        <react_native_1.TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
          <vector_icons_1.Ionicons name="arrow-forward" size={22} color={DS.textPrimary}/>
        </react_native_1.TouchableOpacity>
        <react_native_1.Text style={styles.title}>ساعات العمل الأسبوعية</react_native_1.Text>
        <react_native_1.View style={{ width: 36 }}/>
      </react_native_1.View>

      <react_native_1.Text style={styles.timezoneHint}>المنطقة الزمنية: {timezone}</react_native_1.Text>

      {/* Days list */}
      {DAYS.map((day) => {
            const off = isDayOff(day);
            const isExpanded = expandedDay === day;
            const ranges = weekly[day] || [];
            return (<react_native_1.View key={day} style={[styles.dayCard, off && styles.dayCardOff]}>
            {/* Day Row — always visible */}
            <react_native_1.TouchableOpacity style={styles.dayRow} onPress={() => !off && toggleExpand(day)} activeOpacity={off ? 1 : 0.7}>
              <react_native_1.View style={styles.dayRowRight}>
                <react_native_1.Switch value={!off} onValueChange={() => toggleDayOff(day)} trackColor={{ false: '#e0dce6', true: 'rgba(152, 132, 180, 0.4)' }} thumbColor={off ? '#ccc' : ACCENT} style={{ transform: [{ scaleX: 0.85 }, { scaleY: 0.85 }] }}/>
                <react_native_1.Text style={[styles.dayLabel, off && styles.dayLabelOff]}>
                  {DAY_LABELS[day]}
                </react_native_1.Text>
              </react_native_1.View>

              <react_native_1.View style={styles.dayRowLeft}>
                {off ? (<react_native_1.Text style={styles.offText}>إجازة</react_native_1.Text>) : (<react_native_1.Text style={styles.summaryText}>{daySummary(day)}</react_native_1.Text>)}
                {!off && (<vector_icons_1.Ionicons name={isExpanded ? 'chevron-up' : 'chevron-down'} size={18} color={DS.textSecondary} style={{ marginRight: 4 }}/>)}
              </react_native_1.View>
            </react_native_1.TouchableOpacity>

            {/* Expanded: time intervals */}
            {isExpanded && !off && (<react_native_1.View style={styles.expandedSection}>
                {ranges.map((r, idx) => (<react_native_1.View key={idx} style={styles.intervalRow}>
                    <react_native_1.View style={styles.intervalCol}>
                      <react_native_1.Text style={styles.intervalLabel}>البدء</react_native_1.Text>
                      <react_native_1.View style={styles.pickerWrap}>
                        <datetimepicker_1.default mode="time" value={(0, time_1.fromMinutes)(r.startMins)} onChange={(_, d) => d && updateInterval(day, idx, 'startMins', d)}/>
                      </react_native_1.View>
                    </react_native_1.View>
                    <react_native_1.View style={styles.intervalCol}>
                      <react_native_1.Text style={styles.intervalLabel}>النهاية</react_native_1.Text>
                      <react_native_1.View style={styles.pickerWrap}>
                        <datetimepicker_1.default mode="time" value={(0, time_1.fromMinutes)(r.endMins)} onChange={(_, d) => d && updateInterval(day, idx, 'endMins', d)}/>
                      </react_native_1.View>
                    </react_native_1.View>
                    <react_native_1.TouchableOpacity onPress={() => removeInterval(day, idx)} style={styles.trashBtn} accessibilityLabel="حذف الفترة">
                      <vector_icons_1.Ionicons name="trash-outline" size={18} color={DS.textSecondary}/>
                    </react_native_1.TouchableOpacity>
                  </react_native_1.View>))}

                <react_native_1.View style={styles.expandedActions}>
                  <react_native_1.TouchableOpacity onPress={() => addInterval(day)} style={styles.addIntervalBtn}>
                    <vector_icons_1.Ionicons name="add-circle-outline" size={18} color={ACCENT}/>
                    <react_native_1.Text style={styles.addIntervalText}>إضافة فترة</react_native_1.Text>
                  </react_native_1.TouchableOpacity>

                  <react_native_1.TouchableOpacity onPress={() => onCopyToAll(day)} style={styles.copyAllBtn}>
                    <vector_icons_1.Ionicons name="copy-outline" size={16} color={DS.textSecondary}/>
                    <react_native_1.Text style={styles.copyAllText}>نسخ للكل</react_native_1.Text>
                  </react_native_1.TouchableOpacity>
                </react_native_1.View>
              </react_native_1.View>)}
          </react_native_1.View>);
        })}

      {/* Save */}
      <react_native_1.TouchableOpacity onPress={onSave} style={styles.saveBtn} activeOpacity={0.8}>
        <react_native_1.Text style={styles.saveBtnText}>حفظ التغييرات</react_native_1.Text>
      </react_native_1.TouchableOpacity>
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
        marginBottom: 4,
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
    timezoneHint: {
        fontSize: 12,
        color: DS.textSecondary,
        marginBottom: 16,
        ...setupRTL_1.Rtl.text,
    },
    /* ─── Day Card ─── */
    dayCard: {
        backgroundColor: '#fff',
        borderRadius: 14,
        borderWidth: 1,
        borderColor: CARD_BORDER,
        marginBottom: 10,
        overflow: 'hidden',
    },
    dayCardOff: {
        backgroundColor: '#fafafa',
    },
    dayRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 12,
        paddingHorizontal: 14,
    },
    dayRowRight: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    dayRowLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        flexShrink: 1,
    },
    dayLabel: {
        fontSize: 15,
        fontWeight: '600',
        color: DS.textPrimary,
        ...setupRTL_1.Rtl.text,
    },
    dayLabelOff: {
        color: DS.textTertiary,
    },
    summaryText: {
        fontSize: 13,
        color: DS.textSecondary,
        ...setupRTL_1.Rtl.text,
    },
    offText: {
        fontSize: 13,
        color: DS.textTertiary,
        fontStyle: 'italic',
        ...setupRTL_1.Rtl.text,
    },
    /* ─── Expanded Section ─── */
    expandedSection: {
        paddingHorizontal: 14,
        paddingBottom: 14,
        paddingTop: 2,
        borderTopWidth: 1,
        borderTopColor: CARD_BORDER,
        backgroundColor: SUBTLE_FILL,
    },
    intervalRow: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 10,
        marginTop: 10,
    },
    intervalCol: {
        flex: 1,
        alignItems: 'flex-end',
    },
    intervalLabel: {
        fontSize: 12,
        color: DS.textSecondary,
        marginBottom: 4,
        ...setupRTL_1.Rtl.text,
    },
    pickerWrap: {
        alignSelf: 'stretch',
        alignItems: 'flex-end',
        width: '100%',
    },
    trashBtn: {
        padding: 8,
        borderRadius: 8,
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: CARD_BORDER,
    },
    /* ─── Expanded Actions ─── */
    expandedActions: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 12,
    },
    addIntervalBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: 'rgba(152, 132, 180, 0.3)',
        backgroundColor: '#fff',
    },
    addIntervalText: {
        fontSize: 13,
        color: ACCENT,
        fontWeight: '500',
        ...setupRTL_1.Rtl.text,
    },
    copyAllBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingVertical: 8,
        paddingHorizontal: 10,
        borderRadius: 10,
    },
    copyAllText: {
        fontSize: 12,
        color: DS.textSecondary,
        ...setupRTL_1.Rtl.text,
    },
    /* ─── Save ─── */
    saveBtn: {
        marginTop: 20,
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
