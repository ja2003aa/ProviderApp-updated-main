import React, { useMemo } from 'react';
import { Dimensions, StyleSheet, Text, View } from 'react-native';

const CHART_HEIGHT = 180;

type Props = {
  labels: string[];
  values: number[];
  accentColor?: string;
  width?: number;
};

/** Single-series bar chart without SVG (Fabric-safe). */
export function SimpleBarChart({
  labels,
  values,
  accentColor = '#9884b4',
  width = Dimensions.get('window').width - 64,
}: Props) {
  const maxValue = useMemo(() => {
    const peak = Math.max(...values, 0);
    return peak > 0 ? peak : 1;
  }, [values]);

  return (
    <View style={[styles.chart, { width }]}>
      <View style={styles.gridLine} />
      <View style={styles.barsRow}>
        {labels.map((label, index) => {
          const value = values[index] ?? 0;
          const barHeight = Math.max((value / maxValue) * CHART_HEIGHT, value > 0 ? 4 : 2);

          return (
            <View key={`${label}-${index}`} style={styles.dayCol}>
              <View style={styles.barColumn}>
                {value > 0 ? <Text style={styles.barValue}>{Math.round(value)}</Text> : null}
                <View style={[styles.bar, { height: barHeight, backgroundColor: accentColor }]} />
              </View>
              <Text style={styles.dayLabel} numberOfLines={1}>
                {label}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
