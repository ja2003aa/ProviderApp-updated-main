import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { toLocalISODate } from '../../lib/time';
import { BackButton } from '../ui';
import {
  WORKING_HOURS_SAVE_LABEL,
  workingHoursButtonWidth,
  workingHoursSaveButtonStyles,
} from './working-hours-save-button';
import { workingHoursScreenTitleStyle } from './working-hours-styles';
import {
  addOffPeriodRange,
  expandOffPeriodsToDateSet,
  type OffPeriod,
} from '../../lib/calendar/offPeriodsHelpers';
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  addMonths,
  subMonths,
  startOfWeek,
  endOfWeek,
  isToday,
  differenceInDays,
  isBefore,
  startOfDay,
} from 'date-fns';
import { DesignSystem } from '../../utils/designSystem';
import {
  formatGregorianDate,
  formatGregorianDateLong,
  formatGregorianDayMonth,
  formatGregorianMonthYear,
  toWesternDigits,
} from '../../lib/utils';
import { Rtl } from '../../lib/setupRTL';
import { useTabScreenBottomPadding } from '../../hooks/useTabScreenBottomPadding';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const DS = DesignSystem.colors;
const ACCENT = DS.primary;
const CARD_BORDER = '#eceaf3';
const SUBTLE_FILL = 'rgba(0, 0, 0, 0.04)';
/** صف أسهم الشهر LTR حتى لا تنعكس الأيقونات تحت forceRTL */
const CALENDAR_LTR = { direction: 'ltr' as const };

const WEEKDAY_LABELS = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'];

interface Props {
  offPeriods: OffPeriod[];
  onOffPeriodsChange: (periods: OffPeriod[]) => void;
  onSave: () => void;
  onBack: () => void;
}

/** Group individual date OffPeriods into contiguous ranges for display */
function groupPeriodsIntoRanges(
  periods: OffPeriod[]
): Array<{ startDate: string; endDate: string; days: number }> {
  const dateSet = expandOffPeriodsToDateSet(periods);
  const sorted = Array.from(dateSet).sort();
  if (sorted.length === 0) return [];

  const ranges: Array<{ startDate: string; endDate: string; days: number }> = [];
  let rangeStart = sorted[0];
  let prev = sorted[0];

  for (let i = 1; i < sorted.length; i++) {
    const prevDate = new Date(prev + 'T12:00:00');
    const currDate = new Date(sorted[i] + 'T12:00:00');
    const diffMs = currDate.getTime() - prevDate.getTime();
    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 1) {
      prev = sorted[i];
    } else {
      const days = differenceInDays(new Date(prev + 'T12:00:00'), new Date(rangeStart + 'T12:00:00')) + 1;
      ranges.push({ startDate: rangeStart, endDate: prev, days });
      rangeStart = sorted[i];
      prev = sorted[i];
    }
  }
  // Push last range
  const days = differenceInDays(new Date(prev + 'T12:00:00'), new Date(rangeStart + 'T12:00:00')) + 1;
  ranges.push({ startDate: rangeStart, endDate: prev, days });

  return ranges;
}

/** Remove an entire range from offPeriods */
function removeRange(periods: OffPeriod[], startDate: string, endDate: string): OffPeriod[] {
  const dateSet = expandOffPeriodsToDateSet(periods);
  const rangeStart = new Date(startDate + 'T12:00:00');
  const rangeEnd = new Date(endDate + 'T12:00:00');
  for (let d = new Date(rangeStart); d <= rangeEnd; d.setDate(d.getDate() + 1)) {
    const ymd = toLocalISODate(d);
    dateSet.delete(ymd);
  }
  return Array.from(dateSet)
    .sort()
    .map((date) => ({ date }));
}

export default function VacationsScreen({
  offPeriods,
  onOffPeriodsChange,
  onSave,
  onBack,
}: Props) {
  const tabBottomPadding = useTabScreenBottomPadding();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [showCalendar, setShowCalendar] = useState(false);

  // Range selection state
  const [rangeStart, setRangeStart] = useState<string | null>(null);
  const [rangeEnd, setRangeEnd] = useState<string | null>(null);

  const vacationDates = useMemo(() => expandOffPeriodsToDateSet(offPeriods), [offPeriods]);
  const groupedRanges = useMemo(() => groupPeriodsIntoRanges(offPeriods), [offPeriods]);

  /** Handle calendar day tap for range selection */
  const handleDayPress = (date: Date) => {
    const iso = toLocalISODate(date);

    if (!rangeStart) {
      // First tap → set start
      setRangeStart(iso);
      setRangeEnd(null);
    } else if (!rangeEnd) {
      // Second tap → set end (or same day for single-day vacation)
      if (iso < rangeStart) {
        // User tapped a date before start → swap
        setRangeEnd(rangeStart);
        setRangeStart(iso);
      } else {
        setRangeEnd(iso);
      }
    } else {
      // Both set → restart
      setRangeStart(iso);
      setRangeEnd(null);
    }
  };

  /** Add the selected range as vacation */
  const confirmRange = () => {
    if (!rangeStart) return;
    const end = rangeEnd || rangeStart; // single day if no end
    const updated = addOffPeriodRange(offPeriods, rangeStart, end);
    onOffPeriodsChange(updated);
    setRangeStart(null);
    setRangeEnd(null);
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
  };

  /** Remove an entire vacation range */
  const handleRemoveRange = (startDate: string, endDate: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    const updated = removeRange(offPeriods, startDate, endDate);
    onOffPeriodsChange(updated);
  };

  /** Check if a date is in the selection range */
  const isInSelectionRange = (iso: string): 'start' | 'end' | 'mid' | null => {
    if (!rangeStart) return null;
    if (iso === rangeStart && !rangeEnd) return 'start';
    if (!rangeEnd) return null;
    const start = rangeStart < rangeEnd ? rangeStart : rangeEnd;
    const end = rangeStart < rangeEnd ? rangeEnd : rangeStart;
    if (iso === start) return 'start';
    if (iso === end) return 'end';
    if (iso > start && iso < end) return 'mid';
    return null;
  };

  /** Count days in current selection */
  const selectionDayCount = (): number => {
    if (!rangeStart) return 0;
    if (!rangeEnd) return 1;
    return differenceInDays(
      new Date((rangeEnd > rangeStart ? rangeEnd : rangeStart) + 'T12:00:00'),
      new Date((rangeEnd > rangeStart ? rangeStart : rangeEnd) + 'T12:00:00')
    ) + 1;
  };

  /** Render the calendar grid */
  const renderCalendar = () => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const calendarStart = startOfWeek(monthStart, { weekStartsOn: 0 });
    const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
    const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

    return (
      <View style={styles.calendarContainer}>
        {/* Calendar Header — LTR حتى يكون ← للشهر السابق و→ للتالي */}
        <View style={[styles.calendarHeader, CALENDAR_LTR]}>
          <TouchableOpacity
            onPress={() => setCurrentMonth(subMonths(currentMonth, 1))}
            hitSlop={10}
            accessibilityLabel="الشهر السابق"
          >
            <Ionicons name="chevron-back" size={22} color={DS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.calendarMonthText}>
            {formatGregorianMonthYear(currentMonth)}
          </Text>
          <TouchableOpacity
            onPress={() => setCurrentMonth(addMonths(currentMonth, 1))}
            hitSlop={10}
            accessibilityLabel="الشهر التالي"
          >
            <Ionicons name="chevron-forward" size={22} color={DS.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* Weekday labels */}
        <View style={styles.weekdayRow}>
          {WEEKDAY_LABELS.map((label, idx) => (
            <View key={idx} style={styles.weekdayCell}>
              <Text style={styles.weekdayLabel}>{label}</Text>
            </View>
          ))}
        </View>

        {/* Calendar days */}
        <View style={styles.calendarGrid}>
          {days.map((date, idx) => {
            const iso = toLocalISODate(date);
            const isVacation = vacationDates.has(iso);
            const isCurrentMonth = isSameMonth(date, currentMonth);
            const isTodayDate = isToday(date);
            const isPastDate = isBefore(startOfDay(date), startOfDay(new Date()));
            const selectionState = isInSelectionRange(iso);

            return (
              <TouchableOpacity
                key={idx}
                style={[
                  styles.calendarDay,
                  !isCurrentMonth && styles.calendarDayOtherMonth,
                  isVacation && !selectionState && styles.calendarDayVacation,
                  isTodayDate && styles.calendarDayToday,
                  selectionState === 'start' && styles.calendarDayRangeStart,
                  selectionState === 'end' && styles.calendarDayRangeEnd,
                  selectionState === 'mid' && styles.calendarDayRangeMid,
                  isPastDate && { opacity: 0.2 },
                ]}
                onPress={() => {
                  if (!isPastDate) handleDayPress(date);
                }}
                activeOpacity={isPastDate ? 1 : 0.6}
              >
                <Text
                  style={[
                    styles.calendarDayText,
                    !isCurrentMonth && styles.calendarDayTextOther,
                    isVacation && !selectionState && styles.calendarDayTextVacation,
                    isTodayDate && styles.calendarDayTextToday,
                    (selectionState === 'start' || selectionState === 'end') &&
                      styles.calendarDayTextSelected,
                  ]}
                >
                  {toWesternDigits(format(date, 'd'))}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Selection hint */}
        <Text style={styles.calendarHint}>
          {!rangeStart
            ? 'اضغطي على يوم البداية'
            : !rangeEnd
              ? 'الآن اضغطي على يوم النهاية (أو نفس اليوم لإجازة يوم واحد)'
              : `تم تحديد ${selectionDayCount()} ${selectionDayCount() === 1 ? 'يوم' : 'أيام'}`}
        </Text>

        {/* Confirm button */}
        {rangeStart && (
          <View style={styles.calendarActions}>
            <TouchableOpacity
              onPress={() => {
                setRangeStart(null);
                setRangeEnd(null);
              }}
              style={styles.cancelRangeBtn}
            >
              <Text style={styles.cancelRangeText}>إلغاء</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={confirmRange} style={styles.confirmRangeBtn}>
              <Text style={styles.confirmRangeText}>
                إضافة {rangeEnd ? '' : 'يوم '}الإجازة
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  /** Format a range for display */
  const formatRange = (startDate: string, endDate: string, days: number): string => {
    const start = new Date(startDate + 'T12:00:00');
    const end = new Date(endDate + 'T12:00:00');
    if (days === 1) {
      return formatGregorianDateLong(start);
    }
    return `${formatGregorianDayMonth(start)} — ${formatGregorianDate(end)}`;
  };

  const dayCountLabel = (days: number): string => {
    if (days === 1) return 'يوم واحد';
    if (days === 2) return 'يومين';
    if (days >= 3 && days <= 10) return `${days} أيام`;
    return `${days} يوم`;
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
        <Text style={styles.title}>الإجازات</Text>
        <BackButton onPress={onBack} iconColor={DS.textPrimary} />
      </View>

      {/* Add Vacation Button */}
      <TouchableOpacity
        onPress={() => {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          setShowCalendar(!showCalendar);
          if (showCalendar) {
            setRangeStart(null);
            setRangeEnd(null);
          }
        }}
        style={[styles.addBtn, workingHoursButtonWidth, showCalendar && styles.addBtnActive]}
        activeOpacity={0.7}
      >
        <Ionicons
          name={showCalendar ? 'close-circle-outline' : 'add-circle-outline'}
          size={22}
          color={showCalendar ? DS.textSecondary : ACCENT}
        />
        <Text style={[styles.addBtnText, showCalendar && styles.addBtnTextActive]}>
          {showCalendar ? 'إغلاق التقويم' : 'إضافة إجازة'}
        </Text>
      </TouchableOpacity>

      {/* Calendar — shown when adding */}
      {showCalendar && renderCalendar()}

      {/* Vacation Ranges */}
      {groupedRanges.length > 0 ? (
        <View style={styles.rangesSection}>
          <Text style={styles.rangesTitle}>
            الإجازات المحفوظة ({groupedRanges.length})
          </Text>
          {groupedRanges.map((range, idx) => (
            <View key={idx} style={[styles.rangeCard, Rtl.rowLtr]}>
              <TouchableOpacity
                onPress={() => handleRemoveRange(range.startDate, range.endDate)}
                style={styles.rangeDeleteBtn}
                accessibilityLabel="حذف الإجازة"
              >
                <Ionicons name="trash-outline" size={18} color={DS.error} />
              </TouchableOpacity>
              <View style={styles.rangeTextWrap}>
                <Text style={styles.rangeTitle}>{formatRange(range.startDate, range.endDate, range.days)}</Text>
                <Text style={styles.rangeSubtitle}>{dayCountLabel(range.days)}</Text>
              </View>
              <View style={styles.rangeIconWrap}>
                <Ionicons name="sunny-outline" size={20} color={ACCENT} />
              </View>
            </View>
          ))}
        </View>
      ) : (
        <View style={styles.emptySection}>
          <View style={styles.emptyCopyWrap}>
            <Text style={styles.emptyText}>لا توجد إجازات محددة</Text>
            <Text style={styles.emptyHint}>اضغطي "إضافة إجازة" لتحديد أيام الإجازة</Text>
          </View>
        </View>
      )}

      {/* Footer */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[workingHoursSaveButtonStyles.button, { marginTop: 12 }]}
          onPress={() => {
            if (rangeStart) {
              // Auto-confirm pending selection
              const end = rangeEnd || rangeStart;
              const updated = addOffPeriodRange(offPeriods, rangeStart, end);
              onOffPeriodsChange(updated);
              setRangeStart(null);
              setRangeEnd(null);
              // Wait for state to propagate before saving
              setTimeout(onSave, 100);
            } else {
              onSave();
            }
          }}
        >
          <Text style={workingHoursSaveButtonStyles.buttonText}>{WORKING_HOURS_SAVE_LABEL}</Text>
        </TouchableOpacity>
      </View>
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
    marginBottom: 16,
    gap: 10,
  },
  headerSide: {
    width: 34,
  },
  title: {
    ...workingHoursScreenTitleStyle,
  },

  /* ─── Add Button ─── */
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(152, 132, 180, 0.3)',
    borderStyle: 'dashed',
    backgroundColor: 'rgba(0, 0, 0, 0.02)',
    marginBottom: 16,
  },
  addBtnActive: {
    borderColor: CARD_BORDER,
    borderStyle: 'solid',
    backgroundColor: '#fafafa',
  },
  addBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: ACCENT,
    ...Rtl.text,
  },
  addBtnTextActive: {
    color: DS.textSecondary,
  },

  /* ─── Calendar ─── */
  calendarContainer: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: CARD_BORDER,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  calendarMonthText: {
    fontSize: 16,
    fontWeight: '600',
    color: DS.textPrimary,
    flex: 1,
    ...Rtl.textCenter,
  },
  weekdayRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekdayCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
  },
  weekdayLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: DS.textSecondary,
    ...Rtl.textCenter,
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarDay: {
    width: '14.28%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  calendarDayOtherMonth: {
    opacity: 0.3,
  },
  calendarDayVacation: {
    backgroundColor: 'rgba(0, 0, 0, 0.06)',
  },
  calendarDayToday: {
    borderWidth: 1,
    borderColor: CARD_BORDER,
  },
  calendarDayRangeStart: {
    backgroundColor: ACCENT,
    borderTopRightRadius: 8,
    borderBottomRightRadius: 8,
    borderTopLeftRadius: 0,
    borderBottomLeftRadius: 0,
  },
  calendarDayRangeEnd: {
    backgroundColor: ACCENT,
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
    borderTopRightRadius: 0,
    borderBottomRightRadius: 0,
  },
  calendarDayRangeMid: {
    backgroundColor: 'rgba(0, 0, 0, 0.08)',
    borderRadius: 0,
  },
  calendarDayText: {
    fontSize: 14,
    color: DS.textPrimary,
    ...Rtl.textCenter,
  },
  calendarDayTextOther: {
    color: DS.textTertiary,
  },
  calendarDayTextVacation: {
    color: ACCENT,
    fontWeight: '600',
  },
  calendarDayTextToday: {
    color: DS.textPrimary,
    fontWeight: '700',
  },
  calendarDayTextSelected: {
    color: '#fff',
    fontWeight: '700',
  },
  calendarHint: {
    fontSize: 12,
    color: DS.textSecondary,
    marginTop: 12,
    ...Rtl.text,
  },
  calendarActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  cancelRangeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#f2f2f7',
    alignItems: 'center',
  },
  cancelRangeText: {
    fontSize: 14,
    color: DS.textSecondary,
    fontWeight: '500',
    ...Rtl.text,
  },
  confirmRangeBtn: {
    flex: 2,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: ACCENT,
    alignItems: 'center',
  },
  confirmRangeText: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '600',
    ...Rtl.text,
  },

  /* ─── Ranges List ─── */
  rangesSection: {
    marginBottom: 8,
  },
  rangesTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: DS.textPrimary,
    marginBottom: 10,
    ...Rtl.text,
  },
  rangeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    padding: 14,
    marginBottom: 8,
  },
  rangeIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: SUBTLE_FILL,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rangeTextWrap: {
    flex: 1,
    alignSelf: 'stretch',
  },
  rangeTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: DS.textPrimary,
    ...Rtl.text,
  },
  rangeSubtitle: {
    fontSize: 12,
    color: DS.textSecondary,
    marginTop: 2,
    ...Rtl.text,
  },
  rangeDeleteBtn: {
    padding: 8,
    borderRadius: 8,
  },

  /* ─── Empty State ─── */
  emptySection: {
    alignItems: 'stretch',
    paddingVertical: 32,
    gap: 8,
  },
  emptyCopyWrap: {
    width: '100%',
    gap: 8,
    ...Rtl.rowLtr,
  },
  emptyText: {
    fontSize: 15,
    color: DS.textSecondary,
    fontWeight: '500',
    width: '100%',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  emptyHint: {
    fontSize: 12,
    color: DS.textTertiary,
    width: '100%',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
});
