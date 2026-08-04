import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';

export default function KpiCard({
  title,
  value,
  deltaPct,
  loading,
  dataSource,
}: {
  title: string;
  value: string | React.ReactNode;
  deltaPct?: number | null; // e.g., +0.12 for +12%
  loading?: boolean;
  dataSource?: string; // e.g., "Mock" or "Aggregated"
}) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      {loading ? (
        <ActivityIndicator />
      ) : (
        <>
          {typeof value === 'string' ? <Text style={styles.value}>{value}</Text> : value}
          {typeof deltaPct === 'number' && (
            <Text style={[styles.delta, deltaPct >= 0 ? styles.up : styles.down]}>
              {deltaPct >= 0 ? '▲' : '▼'} {Math.abs(deltaPct * 100).toFixed(1)}%
            </Text>
          )}
          {dataSource && (
            <Text style={styles.dataSource}>{dataSource}</Text>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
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
    color: '#333333', 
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