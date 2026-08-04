"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MapsUnavailable = MapsUnavailable;
exports.useMapsNativeReady = useMapsNativeReady;
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
const mapNative_1 = require("../../lib/maps/mapNative");
function MapsUnavailable({ style }) {
    return (<react_native_1.View style={[styles.box, style]}>
      <react_native_1.Text style={styles.title}>الخريطة غير متوفرة في هذا التطبيق</react_native_1.Text>
      <react_native_1.Text style={styles.body}>
        مكتبة الخرائط موجودة في المشروع، لكن{' '}
        <react_native_1.Text style={styles.bold}>Dev Client</react_native_1.Text> الحالي بُني قبل إضافتها.
      </react_native_1.Text>
      <react_native_1.Text style={styles.steps}>
        {react_native_1.Platform.OS === 'ios'
            ? '1. أوقفي Metro\n2. من مجلد المشروع:\n   npm run ios\n3. افتحي التطبيق الجديد على المحاكي/الجهاز'
            : '1. أوقفي Metro\n2. npm run android\n3. افتحي التطبيق الجديد'}
      </react_native_1.Text>
      <react_native_1.Text style={styles.note}>لا تستخدمي Expo Go — الخرائط تعمل فقط في Dev Client بعد إعادة البناء.</react_native_1.Text>
    </react_native_1.View>);
}
function useMapsNativeReady() {
    return (0, mapNative_1.isMapViewNativeLinked)();
}
const styles = react_native_1.StyleSheet.create({
    box: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#f5f5f5',
        padding: 28,
    },
    title: {
        fontFamily: 'NotoNaskhArabic_600SemiBold',
        fontSize: 17,
        color: '#333',
        textAlign: 'center',
        marginBottom: 12,
    },
    body: {
        fontFamily: 'NotoNaskhArabic_400Regular',
        fontSize: 14,
        color: '#555',
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: 16,
    },
    bold: {
        fontFamily: 'NotoNaskhArabic_600SemiBold',
    },
    steps: {
        fontFamily: 'NotoNaskhArabic_500Medium',
        fontSize: 14,
        color: '#9884b4',
        textAlign: 'center',
        lineHeight: 24,
        marginBottom: 12,
    },
    note: {
        fontFamily: 'NotoNaskhArabic_400Regular',
        fontSize: 12,
        color: '#888',
        textAlign: 'center',
        lineHeight: 20,
    },
});
