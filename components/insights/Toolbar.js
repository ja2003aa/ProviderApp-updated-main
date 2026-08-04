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
exports.default = Toolbar;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const datetimepicker_1 = __importDefault(require("@react-native-community/datetimepicker"));
const DashboardFiltersContext_1 = require("../../context/DashboardFiltersContext");
const dateRanges_1 = require("../../utils/dateRanges");
const Tabs_1 = __importDefault(require("./Tabs"));
const PRESETS_AR = [
    { key: 'LAST_7D', label: 'آخر ٧ أيام' },
    { key: 'LAST_30D', label: 'آخر ٣٠ يومًا' },
    { key: 'THIS_MONTH', label: 'هذا الشهر' },
    { key: 'CUSTOM', label: 'مخصّص' },
];
function Toolbar({ activeTab, onChangeTab, }) {
    const { range, preset, setRange } = (0, DashboardFiltersContext_1.useDashboardFilters)();
    const [calendar, setCalendar] = (0, react_1.useState)('hijri');
    const [showStart, setShowStart] = (0, react_1.useState)(false);
    const [showEnd, setShowEnd] = (0, react_1.useState)(false);
    const toggleCal = () => {
        setCalendar(c => (c === 'hijri' ? 'greg' : 'hijri'));
    };
    const fmt = (ms) => {
        const date = new Date(ms);
        if (calendar === 'greg') {
            // Hijri format: 15 رمضان، 1445 (English numbers)
            const hijriDate = new Intl.DateTimeFormat('ar-SA-u-ca-islamic', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            }).format(date);
            // Convert Arabic numerals to English numbers and remove هـ
            const arabicToEnglish = {
                '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
                '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9'
            };
            return hijriDate
                .replace(/[٠١٢٣٤٥٦٧٨٩]/g, (match) => arabicToEnglish[match])
                .replace(/هـ/g, ''); // Remove هـ
        }
        else {
            // Gregorian format: 12 أغسطس، 2025 (Arabic month names, English numbers)
            const day = date.getDate();
            const year = date.getFullYear();
            const monthNames = [
                'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
                'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
            ];
            const month = monthNames[date.getMonth()];
            return `${day} ${month}، ${year}`;
        }
    };
    const onPreset = (key) => {
        if (key === 'CUSTOM')
            return;
        const { range: r } = (0, dateRanges_1.getPresetRange)(key);
        setRange(r, key);
    };
    const onChangeStart = (_, date) => {
        setShowStart(false);
        if (!date)
            return;
        const s = new Date(date);
        s.setHours(0, 0, 0, 0);
        setRange({ start: s.getTime(), end: range.end }, 'CUSTOM');
    };
    const onChangeEnd = (_, date) => {
        setShowEnd(false);
        if (!date)
            return;
        const e = new Date(date);
        e.setHours(23, 59, 59, 999);
        setRange({ start: range.start, end: e.getTime() }, 'CUSTOM');
    };
    return (<react_native_1.View style={styles.sticky}>
      <react_native_1.View style={styles.controls}>
        {/* Toggle (single button) */}
        <react_native_1.View style={styles.toggleRow}>
          <react_native_1.Pressable onPress={toggleCal} style={styles.toggleBtn}>
            <react_native_1.Text style={styles.toggleText}>{calendar === 'hijri' ? 'هجري' : 'ميلادي'}</react_native_1.Text>
          </react_native_1.Pressable>
        </react_native_1.View>

        {/* Presets */}
        <react_native_1.View style={[styles.presets, { flexDirection: 'row' }]}>
          {PRESETS_AR.map(p => {
            const active = p.key === preset;
            return (<react_native_1.Pressable key={p.key} onPress={() => onPreset(p.key)} style={[styles.pill, active && styles.pillActive]}>
                <react_native_1.Text style={[styles.pillText, active && styles.pillTextActive]}>{p.label}</react_native_1.Text>
              </react_native_1.Pressable>);
        })}
        </react_native_1.View>

        {/* Custom dates */}
        <react_native_1.View style={[styles.custom, { flexDirection: 'row' }]}>
          <react_native_1.Pressable style={styles.dateBtn} onPress={() => setShowStart(true)}>
            <react_native_1.Text style={styles.dateText} numberOfLines={1}>{fmt(range.start)}</react_native_1.Text>
          </react_native_1.Pressable>
          <react_native_1.Text style={styles.dash}>–</react_native_1.Text>
          <react_native_1.Pressable style={styles.dateBtn} onPress={() => setShowEnd(true)}>
            <react_native_1.Text style={styles.dateText} numberOfLines={1}>{fmt(range.end)}</react_native_1.Text>
          </react_native_1.Pressable>
        </react_native_1.View>
      </react_native_1.View>

      <Tabs_1.default active={activeTab} onChange={onChangeTab}/>

      {showStart && (<datetimepicker_1.default value={new Date(range.start)} mode="date" display={react_native_1.Platform.OS === 'ios' ? 'inline' : 'default'} onChange={onChangeStart}/>)}
      {showEnd && (<datetimepicker_1.default value={new Date(range.end)} mode="date" display={react_native_1.Platform.OS === 'ios' ? 'inline' : 'default'} onChange={onChangeEnd}/>)}
    </react_native_1.View>);
}
const styles = react_native_1.StyleSheet.create({
    sticky: {
        paddingTop: 6,
        paddingBottom: 8,
    },
    controls: { paddingHorizontal: 16, gap: 8 },
    toggleRow: {
        flexDirection: 'row',
        marginBottom: 6
    },
    toggleBtn: {
        alignSelf: 'flex-end',
        borderRadius: 999,
        borderWidth: 1,
        borderColor: '#E5E5EA',
        paddingVertical: 12,
        paddingHorizontal: 16,
        backgroundColor: '#FFF',
        minHeight: 44,
    },
    toggleText: {
        fontSize: 13,
        color: '#333',
        fontWeight: '600',
        fontFamily: 'NotoNaskhArabic_600SemiBold',
    },
    presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
    pill: {
        borderRadius: 999,
        borderWidth: 1,
        borderColor: '#E5E5EA',
        paddingVertical: 12,
        paddingHorizontal: 16,
        backgroundColor: '#FFF',
        minHeight: 44,
    },
    pillActive: {
        borderColor: '#b499f2',
        borderWidth: 2,
        backgroundColor: '#b499f2'
    },
    pillText: {
        fontSize: 13,
        color: '#333',
        fontFamily: 'NotoNaskhArabic_400Regular',
    },
    pillTextActive: {
        color: '#fff',
        fontWeight: '700',
        fontFamily: 'NotoNaskhArabic_700Bold',
    },
    custom: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
    dateBtn: {
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#E5E5EA',
        paddingVertical: 12,
        paddingHorizontal: 16,
        height: 44,
        width: 140, // Fixed width to accommodate longest date format
        flexShrink: 0, // Prevent shrinking
    },
    dateText: {
        fontSize: 13,
        color: '#333',
        fontFamily: 'NotoNaskhArabic_400Regular',
        textAlign: 'center',
    },
    dash: {
        fontSize: 16,
        color: '#999',
        fontFamily: 'NotoNaskhArabic_400Regular',
    },
});
