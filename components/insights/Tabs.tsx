import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';

type TabKey = 'Overview' | 'Providers' | 'Customers' | 'Operations' | 'Market';
export const TAB_KEYS: TabKey[] = ['Overview', 'Providers', 'Customers', 'Operations', 'Market'];

const LABELS_AR: Record<TabKey, string> = {
  Overview: 'نظرة عامة',
  Providers: 'المزوّدون',
  Customers: 'العميلات',
  Operations: 'العمليات',
  Market: 'السوق',
};

export default function Tabs({
  active,
  onChange,
}: {
  active: TabKey;
  onChange: (t: TabKey) => void;
}) {
  return (
    <View style={[styles.row, { flexDirection: 'row' }]}>
      {TAB_KEYS.map((k) => {
        const selected = k === active;
        return (
          <Pressable key={k} onPress={() => onChange(k)} style={[styles.pill, selected && styles.pillActive]}>
            <Text style={[styles.pillText, selected && styles.pillTextActive]}>{LABELS_AR[k]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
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