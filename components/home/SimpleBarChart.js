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
exports.SimpleBarChart = SimpleBarChart;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const CHART_HEIGHT = 180;
/** Single-series bar chart without SVG (Fabric-safe). */
function SimpleBarChart({ labels, values, accentColor = '#9884b4', width = react_native_1.Dimensions.get('window').width - 64, }) {
    const maxValue = (0, react_1.useMemo)(() => {
        const peak = Math.max(...values, 0);
        return peak > 0 ? peak : 1;
    }, [values]);
    return (<react_native_1.View style={[styles.chart, { width }]}>
      <react_native_1.View style={styles.gridLine}/>
      <react_native_1.View style={styles.barsRow}>
        {labels.map((label, index) => {
            const value = values[index] ?? 0;
            const barHeight = Math.max((value / maxValue) * CHART_HEIGHT, value > 0 ? 4 : 2);
            return (<react_native_1.View key={`${label}-${index}`} style={styles.dayCol}>
              <react_native_1.View style={styles.barColumn}>
                {value > 0 ? <react_native_1.Text style={styles.barValue}>{Math.round(value)}</react_native_1.Text> : null}
                <react_native_1.View style={[styles.bar, { height: barHeight, backgroundColor: accentColor }]}/>
              </react_native_1.View>
              <react_native_1.Text style={styles.dayLabel} numberOfLines={1}>
                {label}
              </react_native_1.Text>
            </react_native_1.View>);
        })}
      </react_native_1.View>
    </react_native_1.View>);
}
const styles = react_native_1.StyleSheet.create({
    chart: {
        height: CHART_HEIGHT + 44,
        justifyContent: 'flex-end',
    },
    gridLine: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 32,
        height: 1,
        backgroundColor: '#e8e8e8',
    },
    barsRow: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        height: CHART_HEIGHT + 32,
    },
    dayCol: {
        flex: 1,
        alignItems: 'center',
        minWidth: 28,
    },
    barColumn: {
        alignItems: 'center',
        justifyContent: 'flex-end',
        height: CHART_HEIGHT + 16,
        width: 22,
    },
    bar: {
        width: 18,
        borderRadius: 6,
    },
    barValue: {
        fontSize: 9,
        color: '#666',
        marginBottom: 2,
    },
    dayLabel: {
        marginTop: 6,
        fontSize: 10,
        color: '#666',
        textAlign: 'center',
    },
});
