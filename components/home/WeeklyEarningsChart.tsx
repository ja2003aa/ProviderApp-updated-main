import React, { useMemo } from 'react';
import { Dimensions, ScrollView, StyleSheet, Text, View } from 'react-native';

const CHART_HEIGHT = 160;
const ACCENT = '#9884b4';
const LAST_WEEK_COLOR = 'rgba(152, 132, 180, 0.45)';

type Props = {
  labels: string[];
  thisWeek: number[];
  lastWeek: number[];
  accentColor?: string;
};

/**
 * Pure View-based weekly chart (no react-native-svg).
 * Avoids Fabric "topSvgLayout" crashes from react-native-chart-kit on RN 0.81+.
 */
export function WeeklyEarningsChart({
  labels,
  thisWeek,
  lastWeek,
  accentColor = ACCENT,
}: Props) {
  const maxValue = useMemo(() => {
    const peak = Math.max(...thisWeek, ...lastWeek, 0);
    return peak > 0 ? peak : 1;
  }, [thisWeek, lastWeek]);

  const chartWidth = Math.max(Dimensions.get('window').width - 64, 350);

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View style={[styles.chart, { width: chartWidth }]}>
        <View style={styles.gridLine} />
        <View style={styles.barsRow}>
          {labels.map((label, index) => {
            const current = thisWeek[index] ?? 0;
            const previous = lastWeek[index] ?? 0;
            const currentHeight = Math.max((current / maxValue) * CHART_HEIGHT, current > 0 ? 4 : 2);
            const previousHeight = Math.max((previous / maxValue) * CHART_HEIGHT, previous > 0 ? 4 : 2);

            return (
              <View key={`${label}-${index}`} style={styles.dayCol}>
                <View style={styles.barPair}>
                  <View style={styles.barColumn}>
                    {current > 0 ? (
                      <Text style={styles.barValue}>{Math.round(current)}</Text>
                    ) : (
                      <View style={styles.barValueSpacer} />
                    )}
                    <View
                      style={[
                        styles.bar,
                        { height: currentHeight, backgroundColor: accentColor },
                      ]}
                    />
                  </View>
                  <View style={styles.barColumn}>
                    <View style={styles.barValueSpacer} />
                    <View
                      style={[
                        styles.bar,
                        { height: previousHeight, backgroundColor: LAST_WEEK_COLOR },
                      ]}
                    />
                  </View>
                </View>
                <Text style={styles.dayLabel}>{label}</Text>
              </View>
            );
          })}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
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
