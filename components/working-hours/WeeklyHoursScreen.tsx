import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Pressable,
  ScrollView,
  StyleSheet,
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { fromMinutes, toMinutes } from '../../lib/time';
import { BackButton } from '../ui';
import {
  WORKING_HOURS_SAVE_LABEL,
  workingHoursSaveButtonStyles,
} from './working-hours-save-button';
import { workingHoursScreenTitleStyle } from './working-hours-styles';
import type { TimeRange } from '../../lib/availability';
import { DesignSystem } from '../../utils/designSystem';
import { Rtl } from '../../lib/setupRTL';
import { useTabScreenBottomPadding } from '../../hooks/useTabScreenBottomPadding';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const DS = DesignSystem.colors;
const ACCENT = DS.primary;
const CARD_BORDER = '#eceaf3';
const SUBTLE_FILL = 'rgba(152, 132, 180, 0.08)';

type DayKey = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';
const DAYS: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const DAY_LABELS: Record<DayKey, string> = {
  sun: 'الأحد',
  mon: 'الاثنين',
  tue: 'الثلاثاء',
  wed: 'الأربعاء',
  thu: 'الخميس',
  fri: 'الجمعة',
  sat: 'السبت',
};

interface Props {
  weekly: Record<DayKey, TimeRange[]>;
  timezone: string;
  onWeeklyChange: (weekly: Record<DayKey, TimeRange[]>) => void;
  onSave: () => void;
  onBack: () => void;
  onCopyToAll: (fromDay: DayKey) => void;
}

/** Format minutes-after-midnight to HH:MM */
function formatTime(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export default function WeeklyHoursScreen({
  weekly,
  timezone,
  onWeeklyChange,
  onSave,
  onBack,
  onCopyToAll,
}: Props) {
  const tabBottomPadding = useTabScreenBottomPadding();
  const [expandedDay, setExpandedDay] = useState<DayKey | null>(null);

  const toggleExpand = (day: DayKey) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedDay(expandedDay === day ? null : day);
  };

  const isDayOff = (day: DayKey) => (weekly[day] || []).length === 0;

  const toggleDayOff = (day: DayKey) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    const copy = { ...weekly };
    if (copy[day] && copy[day].length > 0) {
      copy[day] = [];
    } else {
      copy[day] = [{ startMins: 9 * 60, endMins: 17 * 60 }];
    }
    onWeeklyChange(copy);
  };

  const addInterval = (day: DayKey) => {
    const copy = { ...weekly };
    const prev = copy[day] || [];
    const lastEnd = prev.length > 0 ? prev[prev.length - 1].endMins : 9 * 60;
    const next: TimeRange = { startMins: lastEnd, endMins: Math.min(lastEnd + 60, 24 * 60) };
    copy[day] = [...prev, next];
    onWeeklyChange(copy);
  };

  const removeInterval = (day: DayKey, idx: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    const copy = { ...weekly };
    copy[day] = (copy[day] || []).filter((_, i) => i !== idx);
    onWeeklyChange(copy);
  };

  const updateInterval = (day: DayKey, idx: number, which: 'startMins' | 'endMins', v: Date) => {
    const copy = { ...weekly };
    copy[day] = copy[day].map((r, i) => (i === idx ? { ...r, [which]: toMinutes(v) } : r));
    onWeeklyChange(copy);
  };

  /** Summary text for a day's schedule */
  const daySummary = (day: DayKey): string => {
    const ranges = weekly[day] || [];
    if (ranges.length === 0) return 'إجازة';
    return ranges.map((r) => `${formatTime(r.startMins)} - ${formatTime(r.endMins)}`).join(' ، ');
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[styles.content, { paddingBottom: tabBottomPadding }]}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={[styles.header, Rtl.rowLtr]}>
        <View style={styles.headerSide} />
        <Text style={styles.title}>ساعات العمل الأسبوعية</Text>
        <BackButton onPress={onBack} iconColor={DS.textPrimary} />
      </View>

      <View style={styles.timezoneHintWrap}>
        <Text textAlign="right" style={styles.timezoneHint}>
          المنطقة الزمنية: {timezone}
        </Text>
      </View>

      {/* Days list */}
      {DAYS.map((day) => {
        const off = isDayOff(day);
        const isExpanded = expandedDay === day;
        const ranges = weekly[day] || [];

        return (
          <View key={day} style={[styles.dayCard, off && styles.dayCardOff]}>
            {/* Day Row — always visible */}
            <TouchableOpacity
              style={styles.dayRow}
              onPress={() => !off && toggleExpand(day)}
              activeOpacity={off ? 1 : 0.7}
            >
              <View style={styles.dayMain}>
                <View style={[styles.dayTitleRow, Rtl.rowLtr]}>
                  <Pressable
                    onPress={() => toggleDayOff(day)}
                    style={[styles.dayToggle, !off && styles.dayToggleOn]}
                    accessibilityRole="switch"
                    accessibilityState={{ checked: !off }}
                    hitSlop={6}
                  >
                    <View style={[styles.dayToggleThumb, !off && styles.dayToggleThumbOn]} />
                  </Pressable>
                  <Text style={[styles.dayLabel, off && styles.dayLabelOff, styles.dayLabelFlex]}>
                    {DAY_LABELS[day]}
                  </Text>
                </View>

                {off ? (
                  <Text style={styles.offText}>إجازة</Text>
                ) : (
                  <View style={[styles.dayMetaRow, Rtl.rowLtr]}>
                    <Ionicons
                      name={isExpanded ? 'chevron-up' : 'chevron-down'}
                      size={18}
                      color={DS.textSecondary}
                    />
                    <Text style={[styles.summaryText, styles.summaryTextFlex]}>{daySummary(day)}</Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>

            {/* Expanded: time intervals */}
            {isExpanded && !off && (
              <View style={styles.expandedSection}>
                {ranges.map((r, idx) => (
                  <View key={idx} style={[styles.intervalRow, Rtl.rowLtr]}>
                    <TouchableOpacity
                      onPress={() => removeInterval(day, idx)}
                      style={styles.trashBtn}
                      accessibilityLabel="حذف الفترة"
                    >
                      <Ionicons name="trash-outline" size={18} color={DS.textSecondary} />
                    </TouchableOpacity>
                    <View style={[styles.intervalFields, Rtl.rowLtr]}>
                      <View style={styles.intervalCol}>
                        <Text style={styles.intervalLabel}>البدء</Text>
                        <View style={styles.pickerWrap}>
                          <DateTimePicker
                            mode="time"
                            value={fromMinutes(r.startMins)}
                            onChange={(_, d) => d && updateInterval(day, idx, 'startMins', d)}
                          />
                        </View>
                      </View>
                      <View style={styles.intervalCol}>
                        <Text style={styles.intervalLabel}>النهاية</Text>
                        <View style={styles.pickerWrap}>
                          <DateTimePicker
                            mode="time"
                            value={fromMinutes(r.endMins)}
                            onChange={(_, d) => d && updateInterval(day, idx, 'endMins', d)}
                          />
                        </View>
                      </View>
                    </View>
                  </View>
                ))}

                <View style={[styles.expandedActions, Rtl.rowLtr]}>
                  <TouchableOpacity onPress={() => onCopyToAll(day)} style={[styles.copyAllBtn, Rtl.rowLtr]}>
                    <Text style={styles.copyAllText}>نسخ للكل</Text>
                    <Ionicons name="copy-outline" size={16} color={DS.textSecondary} />
                  </TouchableOpacity>

                  <TouchableOpacity onPress={() => addInterval(day)} style={[styles.addIntervalBtn, Rtl.rowLtr]}>
                    <Text style={styles.addIntervalText}>إضافة فترة</Text>
                    <Ionicons name="add-circle-outline" size={18} color={ACCENT} />
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        );
      })}

      {/* Save */}
      <TouchableOpacity
        onPress={onSave}
        style={[workingHoursSaveButtonStyles.button, workingHoursSaveButtonStyles.buttonWithTopMargin]}
        activeOpacity={0.8}
      >
        <Text style={workingHoursSaveButtonStyles.buttonText}>{WORKING_HOURS_SAVE_LABEL}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: '#f2f2f7',
  },
  content: {
    padding: 16,
    paddingTop: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
    gap: 10,
  },
  headerSide: {
    width: 34,
  },
  title: {
    ...workingHoursScreenTitleStyle,
  },
  timezoneHintWrap: {
    width: '100%',
    marginBottom: 16,
    ...Rtl.rowLtr,
  },
  timezoneHint: {
    fontSize: 12,
    color: DS.textSecondary,
    width: '100%',
    alignSelf: 'stretch',
    textAlign: 'right',
    writingDirection: 'rtl',
  },

  /* ─── Day Card ─── */
  dayCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    marginBottom: 10,
    overflow: 'hidden',
  },
  dayCardOff: {
    backgroundColor: '#fafafa',
  },
  dayRow: {
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  dayMain: {
    flex: 1,
    gap: 6,
    alignSelf: 'stretch',
  },
  dayTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dayToggle: {
    width: 44,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#e0dce6',
    justifyContent: 'center',
    padding: 2,
    flexShrink: 0,
  },
  dayToggleOn: {
    backgroundColor: DS.primaryLight,
  },
  dayToggleThumb: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e5e5ea',
    alignSelf: 'flex-start',
  },
  dayToggleThumbOn: {
    alignSelf: 'flex-end',
    borderColor: 'rgba(255, 255, 255, 0.9)',
  },
  dayMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dayLabelFlex: {
    flex: 1,
  },
  summaryTextFlex: {
    flex: 1,
  },
  dayLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: DS.textPrimary,
    ...Rtl.text,
  },
  dayLabelOff: {
    color: DS.textTertiary,
  },
  summaryText: {
    fontSize: 13,
    color: DS.textSecondary,
    ...Rtl.text,
  },
  offText: {
    fontSize: 13,
    color: DS.textTertiary,
    fontStyle: 'italic',
    ...Rtl.text,
  },

  /* ─── Expanded Section ─── */
  expandedSection: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingTop: 2,
    borderTopWidth: 1,
    borderTopColor: CARD_BORDER,
    backgroundColor: SUBTLE_FILL,
    alignSelf: 'stretch',
    width: '100%',
  },
  intervalRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    marginTop: 10,
    width: '100%',
  },
  intervalFields: {
    flex: 1,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-end',
  },
  intervalCol: {
    flex: 1,
    alignSelf: 'stretch',
  },
  intervalLabel: {
    fontSize: 12,
    color: DS.textSecondary,
    marginBottom: 4,
    width: '100%',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  pickerWrap: {
    alignSelf: 'stretch',
    width: '100%',
    alignItems: 'flex-end',
  },
  trashBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: CARD_BORDER,
    flexShrink: 0,
  },

  /* ─── Expanded Actions ─── */
  expandedActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    width: '100%',
  },
  addIntervalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(152, 132, 180, 0.3)',
    backgroundColor: '#fff',
  },
  addIntervalText: {
    fontSize: 13,
    color: ACCENT,
    fontWeight: '500',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  copyAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  copyAllText: {
    fontSize: 12,
    color: DS.textSecondary,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
});
