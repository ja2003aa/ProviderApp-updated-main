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
exports.WeeklyEarningsChart = WeeklyEarningsChart;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const CHART_HEIGHT = 160;
const ACCENT = '#9884b4';
const LAST_WEEK_COLOR = 'rgba(152, 132, 180, 0.45)';
/**
 * Pure View-based weekly chart (no react-native-svg).
 * Avoids Fabric "topSvgLayout" crashes from react-native-chart-kit on RN 0.81+.
 */
function WeeklyEarningsChart({ labels, thisWeek, lastWeek, accentColor = ACCENT, }) {
    const maxValue = (0, react_1.useMemo)(() => {
        const peak = Math.max(...thisWeek, ...lastWeek, 0);
        return peak > 0 ? peak : 1;
    }, [thisWeek, lastWeek]);
    const chartWidth = Math.max(react_native_1.Dimensions.get('window').width - 64, 350);
    return (<react_native_1.ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <react_native_1.View style={[styles.chart, { width: chartWidth }]}>
        <react_native_1.View style={styles.gridLine}/>
        <react_native_1.View style={styles.barsRow}>
          {labels.map((label, index) => {
            const current = thisWeek[index] ?? 0;
            const previous = lastWeek[index] ?? 0;
            const currentHeight = Math.max((current / maxValue) * CHART_HEIGHT, current > 0 ? 4 : 2);
            const previousHeight = Math.max((previous / maxValue) * CHART_HEIGHT, previous > 0 ? 4 : 2);
            return (<react_native_1.View key={`${label}-${index}`} style={styles.dayCol}>
                <react_native_1.View style={styles.barPair}>
                  <react_native_1.View style={styles.barColumn}>
                    {current > 0 ? (<react_native_1.Text style={styles.barValue}>{Math.round(current)}</react_native_1.Text>) : (<react_native_1.View style={styles.barValueSpacer}/>)}
                    <react_native_1.View style={[
                    styles.bar,
                    { height: currentHeight, backgroundColor: accentColor },
                ]}/>
                  </react_native_1.View>
                  <react_native_1.View style={styles.barColumn}>
                    <react_native_1.View style={styles.barValueSpacer}/>
                    <react_native_1.View style={[
                    styles.bar,
                    { height: previousHeight, backgroundColor: LAST_WEEK_COLOR },
                ]}/>
                  </react_native_1.View>
                </react_native_1.View>
                <react_native_1.Text style={styles.dayLabel}>{label}</react_native_1.Text>
              </react_native_1.View>);
        })}
        </react_native_1.View>
      </react_native_1.View>
    </react_native_1.ScrollView>);
}
const styles = react_native_1.StyleSheet.create({
    chart: {
        height: CHART_HEIGHT + 48,
        marginVertical: 8,
        justifyContent: 'flex-end',
    },
    gridLine: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 36,
        height: 1,
        backgroundColor: '#e8e8e8',
    },
    barsRow: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        height: CHART_HEIGHT + 36,
        paddingHorizontal: 4,
    },
    dayCol: {
        flex: 1,
        alignItems: 'center',
        minWidth: 44,
    },
    barPair: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 4,
        height: CHART_HEIGHT + 20,
    },
    barColumn: {
        alignItems: 'center',
        justifyContent: 'flex-end',
        width: 18,
        height: CHART_HEIGHT + 20,
    },
    bar: {
        width: 16,
        borderRadius: 6,
    },
    barValue: {
        fontSize: 9,
        color: '#666',
        marginBottom: 2,
        textAlign: 'center',
    },
    barValueSpacer: {
        height: 14,
    },
    dayLabel: {
        marginTop: 6,
        fontSize: 11,
        color: '#666',
        textAlign: 'center',
    },
});
