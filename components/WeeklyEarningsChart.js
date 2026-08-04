"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
const react_native_chart_kit_1 = require("react-native-chart-kit");
const screenWidth = react_native_1.Dimensions.get('window').width;
const WeeklyEarningsBlock = ({ thisWeekEarnings, pastWeeksEarnings, }) => {
    const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const totalThisWeek = thisWeekEarnings.reduce((sum, val) => sum + val, 0);
    const averagePastWeeksTotal = pastWeeksEarnings.reduce((sum, week) => sum + week.reduce((wSum, val) => wSum + val, 0), 0) / pastWeeksEarnings.length;
    const percentChange = ((totalThisWeek - averagePastWeeksTotal) / averagePastWeeksTotal) * 100;
    const trendArrow = percentChange >= 0 ? '↑' : '↓';
    const formattedChange = `${trendArrow} ${Math.abs(percentChange).toFixed(1)}% vs last 3 weeks avg`;
    return (<react_native_1.View style={styles.card}>
      <react_native_1.Text style={styles.cardTitle}>💰 Earnings this Week</react_native_1.Text>
      <react_native_1.Text style={styles.bigNumber}>SAR {totalThisWeek.toLocaleString()}</react_native_1.Text>
      <react_native_1.Text style={styles.subText}>{formattedChange}</react_native_1.Text>

      <react_native_chart_kit_1.BarChart data={{
            labels: weekdays,
            datasets: [
                {
                    data: thisWeekEarnings,
                },
            ],
        }} width={screenWidth - 40} height={220} fromZero showValuesOnTopOfBars chartConfig={{
            backgroundGradientFrom: '#fff',
            backgroundGradientTo: '#fff',
            decimalPlaces: 0,
            barPercentage: 0.6,
            color: () => '#b499f2',
            labelColor: () => '#999',
            propsForLabels: {
                fontSize: 12,
            },
        }} style={{ marginTop: 16, borderRadius: 12 }}/>
    </react_native_1.View>);
};
const styles = react_native_1.StyleSheet.create({
    card: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 16,
        marginBottom: 16,
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowOffset: { width: 0, height: 1 },
        shadowRadius: 3,
    },
    cardTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: '#333',
        marginBottom: 6,
    },
    bigNumber: {
        fontSize: 26,
        fontWeight: 'bold',
        color: '#b499f2',
    },
    subText: {
        fontSize: 14,
        color: '#999',
        marginTop: 2,
    },
});
exports.default = WeeklyEarningsBlock;
