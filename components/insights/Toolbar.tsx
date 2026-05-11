import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet, Platform } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useDashboardFilters } from '../../context/DashboardFiltersContext';
import { getPresetRange } from '../../utils/dateRanges';
import Tabs, { TAB_KEYS } from './Tabs';
import type { PresetKey } from '../../types/analytics';

const PRESETS_AR: { key: PresetKey; label: string }[] = [
  { key: 'LAST_7D', label: 'آخر ٧ أيام' },
  { key: 'LAST_30D', label: 'آخر ٣٠ يومًا' },
  { key: 'THIS_MONTH', label: 'هذا الشهر' },
  { key: 'CUSTOM', label: 'مخصّص' },
];

type Cal = 'hijri' | 'greg';

export default function Toolbar({
  activeTab,
  onChangeTab,
}: {
  activeTab: (typeof TAB_KEYS)[number];
  onChangeTab: (t: (typeof TAB_KEYS)[number]) => void;
}) {
  const { range, preset, setRange } = useDashboardFilters();
  const [calendar, setCalendar] = useState<Cal>('hijri');
  const [showStart, setShowStart] = useState(false);
  const [showEnd, setShowEnd] = useState(false);

  const toggleCal = () => {
    setCalendar(c => (c === 'hijri' ? 'greg' : 'hijri'));
  };
  const fmt = (ms: number) => {
    const date = new Date(ms);
    
    if (calendar === 'greg') {
      // Hijri format: 15 رمضان، 1445 (English numbers)
      const hijriDate = new Intl.DateTimeFormat('ar-SA-u-ca-islamic', { 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric'
      }).format(date);
      
      // Convert Arabic numerals to English numbers and remove هـ
      const arabicToEnglish = {
        '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
        '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9'
      };
      
      return hijriDate
        .replace(/[٠١٢٣٤٥٦٧٨٩]/g, (match) => arabicToEnglish[match])
        .replace(/هـ/g, ''); // Remove هـ
    } else {
      // Gregorian format: 12 أغسطس، 2025 (Arabic month names, English numbers)
      const day = date.getDate();
      const year = date.getFullYear();
      const monthNames = [
        'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
        'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
      ];
      const month = monthNames[date.getMonth()];
      
      return `${day} ${month}، ${year}`;
    }
  };

  const onPreset = (key: PresetKey) => {
    if (key === 'CUSTOM') return;
    const { range: r } = getPresetRange(key);
    setRange(r, key);
  };

  const onChangeStart = (_: any, date?: Date) => {
    setShowStart(false);
    if (!date) return;
    const s = new Date(date); s.setHours(0,0,0,0);
    setRange({ start: s.getTime(), end: range.end }, 'CUSTOM');
  };
  const onChangeEnd = (_: any, date?: Date) => {
    setShowEnd(false);
    if (!date) return;
    const e = new Date(date); e.setHours(23,59,59,999);
    setRange({ start: range.start, end: e.getTime() }, 'CUSTOM');
  };

  return (
    <View style={styles.sticky}>
      <View style={styles.controls}>
        {/* Toggle (single button) */}
        <View style={styles.toggleRow}>
          <Pressable onPress={toggleCal} style={styles.toggleBtn}>
            <Text style={styles.toggleText}>{calendar === 'hijri' ? 'هجري' : 'ميلادي'}</Text>
          </Pressable>
        </View>

        {/* Presets */}
        <View style={[styles.presets, { flexDirection: 'row' }]}>
          {PRESETS_AR.map(p => {
            const active = p.key === preset;
            return (
              <Pressable key={p.key} onPress={() => onPreset(p.key)} style={[styles.pill, active && styles.pillActive]}>
                <Text style={[styles.pillText, active && styles.pillTextActive]}>{p.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Custom dates */}
        <View style={[styles.custom, { flexDirection: 'row' }]}>
          <Pressable style={styles.dateBtn} onPress={() => setShowStart(true)}>
            <Text style={styles.dateText} numberOfLines={1}>{fmt(range.start)}</Text>
          </Pressable>
          <Text style={styles.dash}>–</Text>
          <Pressable style={styles.dateBtn} onPress={() => setShowEnd(true)}>
            <Text style={styles.dateText} numberOfLines={1}>{fmt(range.end)}</Text>
          </Pressable>
        </View>
      </View>

      <Tabs active={activeTab} onChange={onChangeTab} />

      {showStart && (
        <DateTimePicker
          value={new Date(range.start)}
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={onChangeStart}
        />
      )}
      {showEnd && (
        <DateTimePicker
          value={new Date(range.end)}
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={onChangeEnd}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sticky: {
    paddingTop: 6,
    paddingBottom: 8,
  },
  controls: { paddingHorizontal: 16, gap: 8 },
  toggleRow: { 
    flexDirection: 'row', 
    marginBottom: 6 
  },
  toggleBtn: {
    alignSelf: 'flex-end',
    borderRadius: 999, 
    borderWidth: 1, 
    borderColor: '#E5E5EA',
    paddingVertical: 12, 
    paddingHorizontal: 16,
    backgroundColor: '#FFF',
    minHeight: 44,
  },
  toggleText: { 
    fontSize: 13, 
    color: '#333', 
    fontWeight: '600',
    fontFamily: 'NotoNaskhArabic_600SemiBold',
  },

  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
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
  pillText: { 
    fontSize: 13, 
    color: '#333',
    fontFamily: 'NotoNaskhArabic_400Regular',
  },
  pillTextActive: { 
    color: '#fff', 
    fontWeight: '700',
    fontFamily: 'NotoNaskhArabic_700Bold',
  },

  custom: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  dateBtn: { 
    alignItems: 'center', 
    justifyContent: 'center',
    borderRadius: 10, 
    borderWidth: 1, 
    borderColor: '#E5E5EA', 
    paddingVertical: 12, 
    paddingHorizontal: 16,
    height: 44,
    width: 140, // Fixed width to accommodate longest date format
    flexShrink: 0, // Prevent shrinking
  },
  dateText: { 
    fontSize: 13, 
    color: '#333',
    fontFamily: 'NotoNaskhArabic_400Regular',
    textAlign: 'center',
  },
  dash: { 
    fontSize: 16, 
    color: '#999',
    fontFamily: 'NotoNaskhArabic_400Regular',
  },
}); 