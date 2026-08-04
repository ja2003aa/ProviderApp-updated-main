"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = KpiCard;
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
function KpiCard({ title, value, deltaPct, loading, dataSource, }) {
    return (<react_native_1.View style={styles.card}>
      <react_native_1.Text style={styles.title}>{title}</react_native_1.Text>
      {loading ? (<react_native_1.ActivityIndicator />) : (<>
          <react_native_1.Text style={styles.value}>{value}</react_native_1.Text>
          {typeof deltaPct === 'number' && (<react_native_1.Text style={[styles.delta, deltaPct >= 0 ? styles.up : styles.down]}>
              {deltaPct >= 0 ? '▲' : '▼'} {Math.abs(deltaPct * 100).toFixed(1)}%
            </react_native_1.Text>)}
          {dataSource && (<react_native_1.Text style={styles.dataSource}>{dataSource}</react_native_1.Text>)}
        </>)}
    </react_native_1.View>);
}
const styles = react_native_1.StyleSheet.create({
    card: {
        borderRadius: 16,
        borderWidth: 1,
        borderColor: '#EFEFF4',
        backgroundColor: '#FFF',
        padding: 16,
        minWidth: 160,
    },
    title: {
        fontSize: 13,
        color: '#6B7280',
        textAlign: 'right',
        fontFamily: 'NotoNaskhArabic_400Regular',
    },
    value: {
        fontSize: 22,
        fontWeight: '700',
        color: '#111',
        textAlign: 'right',
        marginTop: 6,
        fontFamily: 'NotoNaskhArabic_700Bold',
    },
    delta: {
        fontSize: 12,
        marginTop: 4,
        textAlign: 'right',
        fontFamily: 'NotoNaskhArabic_400Regular',
    },
    up: { color: '#16803C' },
    down: { color: '#B42318' },
    dataSource: {
        fontSize: 10,
        color: '#9CA3AF',
        textAlign: 'right',
        marginTop: 2,
        fontFamily: 'NotoNaskhArabic_400Regular',
    },
});
