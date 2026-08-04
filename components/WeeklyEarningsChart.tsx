import React from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { BarChart } from 'react-native-chart-kit';
import { formatSar } from '../../lib/currency/sar';

const screenWidth = Dimensions.get('window').width;

const WeeklyEarningsBlock = ({
  thisWeekEarnings,
  pastWeeksEarnings,
}: {
  thisWeekEarnings: number[];
  pastWeeksEarnings: number[][];
}) => {
  const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const totalThisWeek = thisWeekEarnings.reduce((sum, val) => sum + val, 0);
  const averagePastWeeksTotal =
    pastWeeksEarnings.reduce(
      (sum, week) => sum + week.reduce((wSum, val) => wSum + val, 0),
      0
    ) / pastWeeksEarnings.length;

  const percentChange =
    ((totalThisWeek - averagePastWeeksTotal) / averagePastWeeksTotal) * 100;
  const trendArrow = percentChange >= 0 ? '↑' : '↓';
  const formattedChange = `${trendArrow} ${Math.abs(percentChange).toFixed(
    1
  )}% vs last 3 weeks avg`;

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>💰 Earnings this Week</Text>
      <Text style={styles.bigNumber}>{formatSar(totalThisWeek)}</Text>
      <Text style={styles.subText}>{formattedChange}</Text>

      <BarChart
        data={{
          labels: weekdays,
          datasets: [
            {
              data: thisWeekEarnings,
            },
          ],
        }}
        width={screenWidth - 40}
        height={220}
        fromZero
        showValuesOnTopOfBars
        chartConfig={{
          backgroundGradientFrom: '#fff',
          backgroundGradientTo: '#fff',
          decimalPlaces: 0,
          barPercentage: 0.6,
          color: () => '#b499f2',
          labelColor: () => '#999',
          propsForLabels: {
            fontSize: 12,
          },
        }}
        style={{ marginTop: 16, borderRadius: 12 }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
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

export default WeeklyEarningsBlock;
