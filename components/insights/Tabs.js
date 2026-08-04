"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TAB_KEYS = void 0;
exports.default = Tabs;
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
exports.TAB_KEYS = ['Overview', 'Providers', 'Customers', 'Operations', 'Market'];
const LABELS_AR = {
    Overview: 'نظرة عامة',
    Providers: 'المزوّدون',
    Customers: 'العملاء',
    Operations: 'العمليات',
    Market: 'السوق',
};
function Tabs({ active, onChange, }) {
    return (<react_native_1.View style={[styles.row, { flexDirection: 'row' }]}>
      {exports.TAB_KEYS.map((k) => {
            const selected = k === active;
            return (<react_native_1.Pressable key={k} onPress={() => onChange(k)} style={[styles.pill, selected && styles.pillActive]}>
            <react_native_1.Text style={[styles.pillText, selected && styles.pillTextActive]}>{LABELS_AR[k]}</react_native_1.Text>
          </react_native_1.Pressable>);
        })}
    </react_native_1.View>);
}
const styles = react_native_1.StyleSheet.create({
    row: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4 },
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
    pillText: { fontSize: 13, color: '#333', fontFamily: 'NotoNaskhArabic_400Regular' },
    pillTextActive: { color: '#fff', fontWeight: '700', fontFamily: 'NotoNaskhArabic_700Bold' },
});
