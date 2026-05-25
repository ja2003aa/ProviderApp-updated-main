import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, Alert, ScrollView, Modal, StyleSheet, FlatList, TouchableWithoutFeedback, Platform } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { fromMinutes, toMinutes, toLocalISODate } from '../lib/time';
import { isValidRanges } from '../lib/validation';
import type { TimeRange } from '../lib/availability';
import {
  scheduleTemplateToWorkingTemplate,
  workingWeeklyToScheduleTemplate,
} from '../lib/calendar/scheduleTemplateAvailability';
import {
  addOffPeriodRange,
  expandOffPeriodsToDateSet,
  removeOffPeriodDate,
  toggleOffPeriodDate,
  type OffPeriod,
} from '../lib/calendar/offPeriodsHelpers';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Ionicons } from '@expo/vector-icons';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isSameMonth, addMonths, subMonths, startOfWeek, endOfWeek, isToday } from 'date-fns';
import { ar } from 'date-fns/locale';
import { useAuth } from '../context/AuthContext';
import { usePermissions } from '../hooks/usePermissions';
import { providerFirebaseApi as providerApi } from '../lib/provider/firebase-provider-api';
import type { ProviderProfile } from '../lib/provider/types';
import { DesignSystem } from '../utils/designSystem';
import { Rtl } from '../lib/setupRTL';

const ACCENT = DesignSystem.colors.primary;
const DS = DesignSystem.colors;
const CARD_BORDER = '#eceaf3';
const SUBTLE_FILL = 'rgba(152, 132, 180, 0.1)';
const SUBTLE_BORDER = 'rgba(152, 132, 180, 0.3)';
const CHIP_IDLE_BG = '#f3f3f8';
const CHIP_IDLE_BORDER = '#e5e5ef';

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

const WEEKDAY_LABELS = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'];

interface Employee {
  id: string;
  name: string;
}

type Mode = 'weekly' | 'vacations';

export default function WorkingHoursView({ employeeId: initialEmployeeId }: { employeeId: string }) {
  const { user } = useAuth();
  const { isAdmin, isEmployee } = usePermissions();
  
  // للموظفة: استخدم employeeId الخاص بها فقط
  // للآدمن: يمكن اختيار أي موظفة
  const employeeIdForEmployee = user?.employeeId || user?.teamMemberId || initialEmployeeId || '1';
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(
    isEmployee ? employeeIdForEmployee : (initialEmployeeId || '1')
  );
  const [isAllEmployees, setIsAllEmployees] = useState(false);
  const [mode, setMode] = useState<Mode>('weekly');
  
  // Weekly mode state
  const [weekly, setWeekly] = useState<Record<DayKey, TimeRange[]>>({
    sun: [],
    mon: [],
    tue: [],
    wed: [],
    thu: [],
    fri: [],
    sat: [],
  });
  const [timezone, setTimezone] = useState('Asia/Riyadh');
  const [activeDay, setActiveDay] = useState<DayKey>('sun');

  // Vacation (offPeriods) mode state — synced to Firestore team[].offPeriods
  const [offPeriods, setOffPeriods] = useState<OffPeriod[]>([]);
  const [rangeStart, setRangeStart] = useState<Date | null>(null);
  const [rangeEnd, setRangeEnd] = useState<Date | null>(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [showRangePicker, setShowRangePicker] = useState(false);
  const [showEmployeeDropdown, setShowEmployeeDropdown] = useState(false);
  
  // Maximum booking period settings (للآدمن فقط)
  const [maxBookingPeriodType, setMaxBookingPeriodType] = useState<"months" | "custom" | null>(null);
  const [maxBookingMonths, setMaxBookingMonths] = useState<number>(1);
  const [maxBookingDate, setMaxBookingDate] = useState<Date | null>(null);
  const [showMaxBookingDatePicker, setShowMaxBookingDatePicker] = useState(false);
  const [showMonthsDropdown, setShowMonthsDropdown] = useState(false);
  const [profile, setProfile] = useState<ProviderProfile | null>(null);

  const teamEmployees: Employee[] = React.useMemo(() => {
    return (profile?.team || []).map((m) => ({
      id: m.id,
      name: m.name || 'خبيرة',
    }));
  }, [profile?.team]);

  useEffect(() => {
    (async () => {
      try {
        const p = await providerApi.getProfile();
        setProfile(p);
      } catch (e) {
        console.error('Failed to load profile for working hours:', e);
      }
    })();
  }, []);

  // صاحبة الحساب: نفس معرف مستند الصالون — يُختار تلقائياً في الساعة
  useEffect(() => {
    if (isEmployee || isAllEmployees || !profile?.team?.length) return;
    const accountOwner = profile.team.find((m) => m.employeeRole === 'admin');
    const ownerId = accountOwner?.id || profile.id;
    if (ownerId && selectedEmployeeId !== ownerId) {
      setSelectedEmployeeId(ownerId);
    }
  }, [profile?.team, profile?.id, isEmployee, isAllEmployees]);

  // Live sync when team changes (same document as client app)
  useEffect(() => {
    const stylistDocId = user?.stylistId || user?.id;
    if (!stylistDocId) return;
    const ref = doc(db, 'stylists', stylistDocId);
    return onSnapshot(ref, (snap) => {
      if (!snap.exists()) return;
      const team = (snap.data().team as ProviderProfile['team']) || [];
      setProfile((prev) => (prev ? { ...prev, team } : { ...prev!, team } as ProviderProfile));
    });
  }, [user?.stylistId, user?.id]);

  useEffect(() => {
    if (isAllEmployees) return;
    const member = profile?.team?.find((t) => t.id === selectedEmployeeId);
    if (mode === 'weekly') {
      const tpl = scheduleTemplateToWorkingTemplate(member?.scheduleTemplate);
      setWeekly(tpl.weekly);
      setTimezone(tpl.timezone || 'Asia/Riyadh');
    } else {
      setOffPeriods((member?.offPeriods as OffPeriod[]) || []);
    }
  }, [selectedEmployeeId, isAllEmployees, mode, profile?.team]);

  // Weekly mode functions
  const addInterval = (day: DayKey) => {
    const copy = { ...weekly };
    const prev = copy[day] || [];
    const lastEnd = prev.length > 0 ? prev[prev.length - 1].endMins : 9 * 60;
    const next: TimeRange = { startMins: lastEnd, endMins: Math.min(lastEnd + 60, 24 * 60) };
    copy[day] = [...prev, next];
    setWeekly(copy);
  };

  const updateInterval = (day: DayKey, idx: number, which: 'startMins' | 'endMins', v: Date) => {
    const copy = { ...weekly };
    copy[day] = copy[day].map((r, i) => (i === idx ? { ...r, [which]: toMinutes(v) } : r));
    setWeekly(copy);
  };

  const removeInterval = (day: DayKey, idx: number) => {
    const copy = { ...weekly };
    copy[day] = (copy[day] || []).filter((_, i) => i !== idx);
    setWeekly(copy);
  };

  const copyToAllDays = (from: DayKey) => {
    const base = weekly[from] || [];
    const next = DAYS.reduce((acc, d) => ({ ...acc, [d]: [...base] }), {} as Record<DayKey, TimeRange[]>);
    setWeekly(next);
  };

  const toggleDayOff = (day: DayKey) => {
    const copy = { ...weekly };
    if (copy[day] && copy[day].length > 0) {
      copy[day] = [];
    } else {
      copy[day] = [{ startMins: 9 * 60, endMins: 17 * 60 }];
    }
    setWeekly(copy);
  };

  const onSaveTemplate = async () => {
    for (const d of DAYS) {
      if (!isValidRanges(weekly[d] || [])) {
        Alert.alert('ساعات غير صالحة', `يرجى إصلاح التداخلات أو أوقات البداية/النهاية لليوم: ${DAY_LABELS[d]}`);
        return;
      }
    }
    
    const scheduleTemplate = workingWeeklyToScheduleTemplate(weekly);
    const ok = await persistTeamForEmployee({ scheduleTemplate }, isAllEmployees);
    if (ok) {
      Alert.alert(
        'تم الحفظ',
        isAllEmployees
          ? 'تم تحديث ساعات العمل لجميع الخبيرات.'
          : `تم تحديث ساعات العمل لـ ${teamEmployees.find((e) => e.id === selectedEmployeeId)?.name || 'الخبيرة'}.`
      );
    }
  };

  const notifySaved = () => {
    if ((global as any).onWorkingHoursSaved) {
      (global as any).onWorkingHoursSaved();
    }
  };

  const persistTeamForEmployee = async (
    patch: { scheduleTemplate?: Record<string, { start: string; end: string }>; offPeriods?: OffPeriod[] },
    allEmployees: boolean
  ) => {
    const loadedProfile = profile || (await providerApi.getProfile());
    const team = [...(loadedProfile.team || [])];

    if (allEmployees) {
      for (let i = 0; i < team.length; i++) {
        team[i] = { ...team[i], ...patch };
        if (patch.offPeriods && patch.offPeriods.length === 0) {
          const { offPeriods: _o, ...rest } = team[i] as any;
          team[i] = rest;
        }
        if (patch.scheduleTemplate && Object.keys(patch.scheduleTemplate).length === 0) {
          const { scheduleTemplate: _s, ...rest } = team[i] as any;
          team[i] = rest;
        }
      }
    } else {
      const idx = team.findIndex((t) => t.id === selectedEmployeeId);
      if (idx < 0) {
        Alert.alert('خطأ', 'لم يتم العثور على الخبيرة في الفريق.');
        return false;
      }
      const next = { ...team[idx], ...patch };
      if (!patch.offPeriods?.length) delete (next as any).offPeriods;
      if (patch.scheduleTemplate && Object.keys(patch.scheduleTemplate).length === 0) {
        delete (next as any).scheduleTemplate;
      }
      team[idx] = next;
    }

    await providerApi.updateProfile({ team });
    setProfile({ ...loadedProfile, team });
    notifySaved();
    return true;
  };

  const onSaveOffPeriods = async () => {
    const ok = await persistTeamForEmployee(
      { offPeriods: offPeriods.length > 0 ? offPeriods : [] },
      isAllEmployees
    );
    if (ok) {
      Alert.alert('تم الحفظ', 'تم تحديث الإجازات.');
    }
  };

  const vacationDates = expandOffPeriodsToDateSet(offPeriods);

  const toggleVacationDate = (date: Date) => {
    const iso = toLocalISODate(date);
    setOffPeriods((prev) => toggleOffPeriodDate(prev, iso));
  };

  const applyRangeSelection = () => {
    if (!rangeStart || !rangeEnd) return;
    const startYmd = toLocalISODate(rangeStart);
    const endYmd = toLocalISODate(rangeEnd);
    setOffPeriods((prev) => addOffPeriodRange(prev, startYmd, endYmd));
    setRangeStart(null);
    setRangeEnd(null);
    setShowRangePicker(false);
  };

  const removeVacationDate = (dateYmd: string) => {
    setOffPeriods((prev) => removeOffPeriodDate(prev, dateYmd));
  };

  // Calendar rendering
  const renderCalendar = () => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const calendarStart = startOfWeek(monthStart, { weekStartsOn: 0 });
    const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
    const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

    return (
      <View style={styles.calendarContainer}>
        {/* Calendar Header */}
        <View style={styles.calendarHeader}>
          <TouchableOpacity onPress={() => setCurrentMonth(subMonths(currentMonth, 1))}>
            <Ionicons name="chevron-back" size={24} color={DS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.calendarMonthText}>
            {format(currentMonth, 'MMMM yyyy', { locale: ar })}
          </Text>
          <TouchableOpacity onPress={() => setCurrentMonth(addMonths(currentMonth, 1))}>
            <Ionicons name="chevron-forward" size={24} color={DS.textPrimary} />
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

            return (
              <TouchableOpacity
                key={idx}
                style={[
                  styles.calendarDay,
                  !isCurrentMonth && styles.calendarDayOtherMonth,
                  isVacation && styles.calendarDaySelected,
                  isTodayDate && styles.calendarDayToday,
                ]}
                onPress={() => toggleVacationDate(date)}
              >
                <Text
                  style={[
                    styles.calendarDayText,
                    !isCurrentMonth && styles.calendarDayTextOtherMonth,
                    isVacation && styles.calendarDayTextSelected,
                    isTodayDate && styles.calendarDayTextToday,
                  ]}
                >
                  {format(date, 'd')}
                </Text>
                {isVacation && (
                  <View style={styles.overrideIndicator} />
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  };

  const activeDayOff = (weekly[activeDay] || []).length === 0;

  return (
    <>
    <ScrollView contentContainerStyle={styles.screen} style={styles.screenScroll}>
      <Text style={styles.screenTitle}>ساعات العمل</Text>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>اختر الخبيرة:</Text>
        {isAdmin ? (
          <View style={styles.selectWrap}>
            <TouchableOpacity
              onPress={() => setShowEmployeeDropdown(!showEmployeeDropdown)}
              style={styles.selectTrigger}
            >
              <Text style={styles.selectTriggerText}>
                {isAllEmployees
                  ? 'جميع الخبيرات'
                  : teamEmployees.find((e) => e.id === selectedEmployeeId)?.name || 'اختر الخبيرة'}
              </Text>
              <Ionicons
                name={showEmployeeDropdown ? 'chevron-up' : 'chevron-down'}
                size={20}
                color={DS.textSecondary}
              />
            </TouchableOpacity>

            {showEmployeeDropdown && (
              <View style={styles.dropdown}>
                <FlatList
                  data={[{ id: 'all', name: 'جميع الخبيرات' }, ...teamEmployees]}
                  keyExtractor={(item) => item.id}
                  renderItem={({ item }) => {
                    const isSelected =
                      item.id === 'all'
                        ? isAllEmployees
                        : !isAllEmployees && selectedEmployeeId === item.id;

                    return (
                      <TouchableOpacity
                        onPress={() => {
                          if (item.id === 'all') {
                            setIsAllEmployees(true);
                            setSelectedEmployeeId('');
                          } else {
                            setIsAllEmployees(false);
                            setSelectedEmployeeId(item.id);
                          }
                          setShowEmployeeDropdown(false);
                        }}
                        style={[styles.dropdownItem, isSelected && styles.dropdownItemSelected]}
                      >
                        <Text
                          style={[
                            styles.dropdownItemText,
                            isSelected && styles.dropdownItemTextSelected,
                          ]}
                        >
                          {item.name}
                        </Text>
                        {isSelected ? (
                          <Ionicons name="checkmark-circle" size={20} color={ACCENT} />
                        ) : null}
                      </TouchableOpacity>
                    );
                  }}
                  nestedScrollEnabled
                />
              </View>
            )}
          </View>
        ) : (
          <View style={[styles.selectTrigger, styles.selectTriggerMuted]}>
            <Text style={styles.selectTriggerText}>
              {teamEmployees.find((e) => e.id === selectedEmployeeId)?.name || user?.name || 'الخبيرة'}
            </Text>
          </View>
        )}
      </View>

      {isAdmin && (showEmployeeDropdown || showMonthsDropdown) && (
        <TouchableWithoutFeedback
          onPress={() => {
            setShowEmployeeDropdown(false);
            setShowMonthsDropdown(false);
          }}
        >
          <View style={styles.backdrop} />
        </TouchableWithoutFeedback>
      )}

      {isAdmin && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>الفترة القصوى المتاحة للحجز</Text>
          <Text style={styles.cardHint}>
            حددي الفترة القصوى التي يمكن للعملاء الحجز خلالها. المواعيد بعد هذه الفترة ستكون محجوبة حتى يتم تحديد ساعات العمل لها.
          </Text>

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>نوع الفترة:</Text>
            <View style={styles.segmentRow}>
              <TouchableOpacity
                onPress={() => setMaxBookingPeriodType('months')}
                style={[styles.segment, maxBookingPeriodType === 'months' && styles.segmentActive]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    maxBookingPeriodType === 'months' && styles.segmentTextActive,
                  ]}
                >
                  بعد عدد من الأشهر
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setMaxBookingPeriodType('custom')}
                style={[styles.segment, maxBookingPeriodType === 'custom' && styles.segmentActive]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    maxBookingPeriodType === 'custom' && styles.segmentTextActive,
                  ]}
                >
                  تاريخ محدد
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {maxBookingPeriodType === 'months' && (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>عدد الأشهر:</Text>
              <View style={styles.selectWrap}>
                <TouchableOpacity
                  onPress={() => setShowMonthsDropdown(!showMonthsDropdown)}
                  style={styles.selectTrigger}
                >
                  <Text style={styles.selectTriggerText}>
                    {maxBookingMonths} {maxBookingMonths === 1 ? 'شهر' : 'أشهر'}
                  </Text>
                  <Ionicons
                    name={showMonthsDropdown ? 'chevron-up' : 'chevron-down'}
                    size={20}
                    color={DS.textSecondary}
                  />
                </TouchableOpacity>

                {showMonthsDropdown && (
                  <View style={styles.dropdown}>
                    <FlatList
                      data={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]}
                      keyExtractor={(item) => item.toString()}
                      renderItem={({ item }) => {
                        const isSelected = maxBookingMonths === item;
                        return (
                          <TouchableOpacity
                            onPress={() => {
                              setMaxBookingMonths(item);
                              setShowMonthsDropdown(false);
                            }}
                            style={[styles.dropdownItem, isSelected && styles.dropdownItemSelected]}
                          >
                            <Text
                              style={[
                                styles.dropdownItemText,
                                isSelected && styles.dropdownItemTextSelected,
                              ]}
                            >
                              {item} {item === 1 ? 'شهر' : 'أشهر'}
                            </Text>
                            {isSelected ? (
                              <Ionicons name="checkmark-circle" size={20} color={ACCENT} />
                            ) : null}
                          </TouchableOpacity>
                        );
                      }}
                      nestedScrollEnabled
                    />
                  </View>
                )}
              </View>
            </View>
          )}

          {maxBookingPeriodType === 'custom' && (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>التاريخ المحدد:</Text>
              <TouchableOpacity
                onPress={() => setShowMaxBookingDatePicker(true)}
                style={styles.fieldBtn}
              >
                <Text style={styles.fieldBtnText}>
                  {maxBookingDate
                    ? format(maxBookingDate, 'EEEE، d MMMM yyyy', { locale: ar })
                    : 'اختر التاريخ'}
                </Text>
                <Ionicons name="calendar-outline" size={20} color={DS.textSecondary} />
              </TouchableOpacity>
            </View>
          )}

          {maxBookingPeriodType ? (
            <TouchableOpacity
              onPress={async () => {
                try {
                  const updates: Partial<ProviderProfile> = {
                    maxBookingPeriodType,
                    maxBookingMonths: maxBookingPeriodType === 'months' ? maxBookingMonths : null,
                    maxBookingDate:
                      maxBookingPeriodType === 'custom' && maxBookingDate
                        ? toLocalISODate(maxBookingDate)
                        : null,
                  };
                  await providerApi.updateProfile(updates);
                  Alert.alert('تم الحفظ', 'تم تحديث إعدادات الفترة القصوى للحجز بنجاح.');
                } catch (error) {
                  console.error('Error saving max booking period:', error);
                  Alert.alert('خطأ', 'فشل حفظ الإعدادات. يرجى المحاولة مرة أخرى.');
                }
              }}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText}>حفظ الإعدادات</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      )}

      <View style={styles.segmentRow}>
        <TouchableOpacity
          onPress={() => setMode('weekly')}
          style={[styles.segment, mode === 'weekly' && styles.segmentActive]}
        >
          <Text style={[styles.segmentText, mode === 'weekly' && styles.segmentTextActive]}>أسبوعي</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setMode('vacations')}
          style={[styles.segment, mode === 'vacations' && styles.segmentActive]}
        >
          <Text style={[styles.segmentText, mode === 'vacations' && styles.segmentTextActive]}>الإجازات</Text>
        </TouchableOpacity>
      </View>

      {mode === 'weekly' ? (
        <View style={styles.card}>
          <Text style={styles.timezoneText}>المنطقة الزمنية: {timezone}</Text>

          <View style={styles.dayChipsRow}>
            {DAYS.map((d) => (
              <TouchableOpacity
                key={d}
                onPress={() => setActiveDay(d)}
                style={[styles.dayChip, activeDay === d && styles.dayChipActive]}
              >
                <Text style={[styles.dayChipText, activeDay === d && styles.dayChipTextActive]}>
                  {DAY_LABELS[d]}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.weeklyBlock}>
            <TouchableOpacity
              onPress={() => toggleDayOff(activeDay)}
              style={[styles.dayOffToggle, !activeDayOff && styles.dayOffToggleActive]}
            >
              <Text style={[styles.dayOffTitle, activeDayOff && styles.dayOffTitleMuted]}>
                {activeDayOff ? 'يوم إجازة' : 'يوم عمل'}
              </Text>
              <Text style={styles.dayOffHint}>اضغطي للتبديل</Text>
            </TouchableOpacity>

            {(weekly[activeDay] || []).map((r, idx) => (
              <View key={idx} style={styles.intervalCard}>
                <Text style={styles.intervalLabel}>فترة {idx + 1}</Text>
                <View style={styles.intervalRow}>
                  <View style={styles.intervalCol}>
                    <Text style={styles.intervalColLabel}>البدء</Text>
                    <View style={styles.pickerWrap}>
                      <DateTimePicker
                        mode="time"
                        value={fromMinutes(r.startMins)}
                        onChange={(_, d) => d && updateInterval(activeDay, idx, 'startMins', d)}
                      />
                    </View>
                  </View>
                  <View style={styles.intervalCol}>
                    <Text style={styles.intervalColLabel}>النهاية</Text>
                    <View style={styles.pickerWrap}>
                      <DateTimePicker
                        mode="time"
                        value={fromMinutes(r.endMins)}
                        onChange={(_, d) => d && updateInterval(activeDay, idx, 'endMins', d)}
                      />
                    </View>
                  </View>
                  <TouchableOpacity
                    onPress={() => removeInterval(activeDay, idx)}
                    style={styles.iconBtn}
                    accessibilityLabel="حذف الفترة"
                  >
                    <Ionicons name="trash-outline" size={20} color={DS.textSecondary} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}

            {(weekly[activeDay] || []).length > 0 && (
              <TouchableOpacity
                onPress={() => addInterval(activeDay)}
                style={[styles.outlineBtn, styles.outlineBtnAlignEnd]}
              >
                <Text style={styles.secondaryBtnText}>+ إضافة فترة</Text>
              </TouchableOpacity>
            )}

            <View style={styles.actionRow}>
              <TouchableOpacity onPress={() => copyToAllDays(activeDay)} style={styles.outlineBtn}>
                <Text style={styles.secondaryBtnText}>نسخ إلى جميع الأيام</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onSaveTemplate} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>حفظ</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.card}>
          <View style={{ gap: 8, marginBottom: 8 }}>
            <TouchableOpacity onPress={() => setShowRangePicker(true)} style={styles.fieldBtn}>
              <Text style={styles.fieldBtnText}>
                {rangeStart && rangeEnd
                  ? `${format(rangeStart, 'yyyy-MM-dd')} - ${format(rangeEnd, 'yyyy-MM-dd')}`
                  : 'اختر فترة (من تاريخ إلى تاريخ)'}
              </Text>
              <Ionicons name="calendar-outline" size={20} color={DS.textSecondary} />
            </TouchableOpacity>
            {rangeStart && rangeEnd ? (
              <TouchableOpacity onPress={applyRangeSelection} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>تطبيق على الفترة</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {renderCalendar()}

          <Text style={styles.hintText}>
            اضغطي على اليوم في التقويم لتحديده إجازة أو إلغائها، ثم احفظي.
          </Text>

          <Text style={styles.vacationListTitle}>أيام الإجازة ({vacationDates.size})</Text>
          {Array.from(vacationDates)
            .sort()
            .map((date) => {
              const dateObj = new Date(date + 'T00:00:00');
              return (
                <View key={date} style={styles.vacationItem}>
                  <Text style={styles.vacationItemText}>
                    {format(dateObj, 'EEEE، d MMMM yyyy', { locale: ar })}
                  </Text>
                  <TouchableOpacity
                    onPress={() => removeVacationDate(date)}
                    style={styles.iconBtn}
                    accessibilityLabel="حذف الإجازة"
                  >
                    <Ionicons name="trash-outline" size={20} color={DS.textSecondary} />
                  </TouchableOpacity>
                </View>
              );
            })}
          {vacationDates.size === 0 ? (
            <Text style={styles.emptyText}>لا توجد إجازات محددة</Text>
          ) : null}
          <TouchableOpacity
            onPress={onSaveOffPeriods}
            style={[styles.primaryBtn, { marginTop: 16 }]}
          >
            <Text style={styles.primaryBtnText}>حفظ الإجازات</Text>
          </TouchableOpacity>

          {/* Range Picker Modal */}
          <Modal
            visible={showRangePicker}
            transparent={true}
            animationType="fade"
            onRequestClose={() => setShowRangePicker(false)}
          >
            <View style={styles.modalOverlay}>
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>اختر فترة</Text>
                  <TouchableOpacity onPress={() => setShowRangePicker(false)}>
                    <Ionicons name="close" size={24} color={DS.textPrimary} />
                  </TouchableOpacity>
                </View>
                <View style={styles.rangePickerContainer}>
                  <View style={styles.pickerWrap}>
                    <Text style={styles.rangeLabel}>من تاريخ:</Text>
                    <DateTimePicker
                      mode="date"
                      value={rangeStart || new Date()}
                      onChange={(_, date) => date && setRangeStart(date)}
                    />
                  </View>
                  <View style={styles.pickerWrap}>
                    <Text style={styles.rangeLabel}>إلى تاريخ:</Text>
                    <DateTimePicker
                      mode="date"
                      value={rangeEnd || new Date()}
                      onChange={(_, date) => date && setRangeEnd(date)}
                    />
                  </View>
                </View>
                <View style={styles.modalActions}>
                  <TouchableOpacity
                    onPress={() => {
                      setRangeStart(null);
                      setRangeEnd(null);
                      setShowRangePicker(false);
                    }}
                    style={[styles.modalButton, styles.modalButtonCancel]}
                  >
                    <Text style={styles.modalButtonCancelText}>إلغاء</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={applyRangeSelection}
                    style={[styles.modalButton, styles.modalButtonConfirm]}
                    disabled={!rangeStart || !rangeEnd}
                  >
                    <Text style={styles.modalButtonConfirmText}>تطبيق</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        </View>
      )}
    </ScrollView>

    {/* Max Booking Date Picker Modal - خارج ScrollView */}
    <Modal
      visible={showMaxBookingDatePicker}
      transparent={true}
      animationType="slide"
      onRequestClose={() => setShowMaxBookingDatePicker(false)}
    >
      <View style={styles.modalOverlay}>
        <TouchableWithoutFeedback onPress={() => setShowMaxBookingDatePicker(false)}>
          <View style={{ flex: 1 }} />
        </TouchableWithoutFeedback>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>اختر التاريخ القصوى</Text>
            <TouchableOpacity onPress={() => setShowMaxBookingDatePicker(false)}>
              <Ionicons name="close" size={24} color={DS.textPrimary} />
            </TouchableOpacity>
          </View>
          <View style={[styles.rangePickerContainer, styles.pickerWrap]}>
            <DateTimePicker
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              value={maxBookingDate || new Date()}
              minimumDate={new Date()}
              onChange={(event, date) => {
                if (Platform.OS === 'android') {
                  setShowMaxBookingDatePicker(false);
                }
                if (date) {
                  setMaxBookingDate(date);
                }
              }}
            />
          </View>
          {Platform.OS === 'ios' && (
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setShowMaxBookingDatePicker(false)}
                style={[styles.modalButton, styles.modalButtonCancel]}
              >
                <Text style={styles.modalButtonCancelText}>إلغاء</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setShowMaxBookingDatePicker(false)}
                style={[styles.modalButton, styles.modalButtonConfirm]}
              >
                <Text style={styles.modalButtonConfirmText}>تأكيد</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
        <TouchableWithoutFeedback onPress={() => setShowMaxBookingDatePicker(false)}>
          <View style={{ flex: 1 }} />
        </TouchableWithoutFeedback>
      </View>
    </Modal>
  </>
  );
}

const styles = StyleSheet.create({
  screenScroll: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  screen: {
    padding: 16,
    paddingBottom: 32,
    backgroundColor: '#ffffff',
    alignItems: 'stretch',
  },
  screenTitle: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 16,
    alignSelf: 'stretch',
    color: '#241b49',
    ...Rtl.headerText,
  },
  section: {
    marginBottom: 16,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 8,
    alignSelf: 'stretch',
    color: DS.textPrimary,
    ...Rtl.text,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
    alignSelf: 'stretch',
    color: DS.textPrimary,
    ...Rtl.text,
  },
  cardHint: {
    fontSize: 12,
    color: DS.textSecondary,
    marginBottom: 16,
    lineHeight: 18,
    alignSelf: 'stretch',
    ...Rtl.text,
  },
  selectWrap: {
    position: 'relative',
  },
  selectTrigger: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: CHIP_IDLE_BORDER,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectTriggerMuted: {
    backgroundColor: CHIP_IDLE_BG,
  },
  selectTriggerText: {
    flex: 1,
    color: DS.textPrimary,
    fontSize: 16,
    ...Rtl.text,
  },
  dropdown: {
    position: 'absolute',
    top: '100%',
    right: 0,
    left: 0,
    marginTop: 4,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    maxHeight: 200,
    zIndex: 1000,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 5,
  },
  dropdownItem: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: CARD_BORDER,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
  },
  dropdownItemSelected: {
    backgroundColor: SUBTLE_FILL,
  },
  dropdownItemText: {
    flex: 1,
    color: DS.textPrimary,
    fontWeight: '400',
    fontSize: 16,
    ...Rtl.text,
  },
  dropdownItemTextSelected: {
    color: ACCENT,
    fontWeight: '600',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  segment: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: CHIP_IDLE_BORDER,
    backgroundColor: '#fff',
    alignItems: 'flex-end',
  },
  segmentActive: {
    backgroundColor: ACCENT,
    borderColor: ACCENT,
  },
  segmentText: {
    color: '#463a8d',
    fontWeight: '500',
    fontSize: 14,
    alignSelf: 'stretch',
    ...Rtl.text,
  },
  segmentTextActive: {
    color: '#fff',
    fontWeight: '600',
    alignSelf: 'stretch',
    ...Rtl.text,
  },
  timezoneText: {
    marginBottom: 12,
    alignSelf: 'stretch',
    color: DS.textSecondary,
    fontSize: 13,
    ...Rtl.text,
  },
  dayChipsRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
    marginBottom: 12,
    justifyContent: 'flex-start',
    alignItems: 'flex-start',
  },
  dayChip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: CHIP_IDLE_BORDER,
    backgroundColor: CHIP_IDLE_BG,
  },
  dayChipActive: {
    backgroundColor: ACCENT,
    borderColor: ACCENT,
  },
  dayChipText: {
    color: '#463a8d',
    fontSize: 13,
    ...Rtl.text,
  },
  dayChipTextActive: {
    color: '#fff',
    fontWeight: '600',
    ...Rtl.text,
  },
  dayOffToggle: {
    padding: 12,
    borderWidth: 1,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderColor: CARD_BORDER,
    backgroundColor: '#f7f5fb',
  },
  dayOffToggleActive: {
    borderColor: SUBTLE_BORDER,
    backgroundColor: SUBTLE_FILL,
  },
  dayOffTitle: {
    flex: 1,
    color: DS.textPrimary,
    fontWeight: '600',
    ...Rtl.text,
  },
  dayOffTitleMuted: {
    color: DS.textSecondary,
  },
  dayOffHint: {
    fontSize: 12,
    color: DS.textTertiary,
    ...Rtl.text,
  },
  weeklyBlock: {
    gap: 12,
  },
  intervalCard: {
    borderWidth: 1,
    borderColor: CARD_BORDER,
    borderRadius: 12,
    padding: 12,
    backgroundColor: '#fff',
  },
  intervalLabel: {
    alignSelf: 'stretch',
    color: DS.textPrimary,
    fontWeight: '600',
    marginBottom: 4,
    ...Rtl.text,
  },
  intervalRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
    alignItems: 'flex-end',
    justifyContent: 'flex-start',
    alignSelf: 'stretch',
  },
  intervalCol: {
    flex: 1,
    alignItems: 'flex-end',
    alignSelf: 'stretch',
  },
  intervalColLabel: {
    alignSelf: 'stretch',
    color: DS.textSecondary,
    fontSize: 13,
    marginBottom: 4,
    ...Rtl.text,
  },
  pickerWrap: {
    alignSelf: 'stretch',
    alignItems: 'flex-end',
    width: '100%',
  },
  iconBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: CHIP_IDLE_BG,
    borderWidth: 1,
    borderColor: CHIP_IDLE_BORDER,
  },
  outlineBtn: {
    padding: 12,
    borderWidth: 1,
    borderColor: CHIP_IDLE_BORDER,
    borderRadius: 12,
    alignItems: 'flex-end',
    alignSelf: 'stretch',
    backgroundColor: '#fff',
  },
  outlineBtnAlignEnd: {
    alignSelf: 'stretch',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
    justifyContent: 'flex-start',
    alignSelf: 'stretch',
  },
  primaryBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: ACCENT,
    alignItems: 'flex-end',
    alignSelf: 'stretch',
  },
  primaryBtnText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 15,
    alignSelf: 'stretch',
    ...Rtl.text,
  },
  secondaryBtnText: {
    color: DS.textPrimary,
    fontSize: 14,
    alignSelf: 'stretch',
    ...Rtl.text,
  },
  fieldBtn: {
    padding: 12,
    borderWidth: 1,
    borderColor: CHIP_IDLE_BORDER,
    borderRadius: 12,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldBtnText: {
    color: DS.textPrimary,
    flex: 1,
    ...Rtl.text,
  },
  hintText: {
    marginTop: 12,
    marginBottom: 8,
    color: DS.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    alignSelf: 'stretch',
    ...Rtl.text,
  },
  vacationListTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    alignSelf: 'stretch',
    color: DS.textPrimary,
    ...Rtl.text,
  },
  vacationItem: {
    borderWidth: 1,
    borderColor: CARD_BORDER,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
  },
  vacationItemText: {
    fontWeight: '500',
    flex: 1,
    color: DS.textPrimary,
    ...Rtl.text,
  },
  emptyText: {
    color: DS.textTertiary,
    padding: 20,
    alignSelf: 'stretch',
    ...Rtl.text,
  },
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
    marginBottom: 16,
  },
  calendarMonthText: {
    fontSize: 18,
    fontWeight: '600',
    color: DS.textPrimary,
    flex: 1,
    ...Rtl.text,
  },
  weekdayRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  weekdayCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
  weekdayLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: DS.textSecondary,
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
    margin: 2,
    position: 'relative',
  },
  calendarDayOtherMonth: {
    opacity: 0.35,
  },
  calendarDaySelected: {
    backgroundColor: SUBTLE_FILL,
    borderWidth: 1,
    borderColor: ACCENT,
  },
  calendarDayToday: {
    borderWidth: 1,
    borderColor: CARD_BORDER,
    backgroundColor: CHIP_IDLE_BG,
  },
  calendarDayText: {
    fontSize: 14,
    color: DS.textPrimary,
    ...Rtl.textCenter,
  },
  calendarDayTextOtherMonth: {
    color: DS.textTertiary,
  },
  calendarDayTextSelected: {
    color: ACCENT,
    fontWeight: '600',
  },
  calendarDayTextToday: {
    color: DS.textPrimary,
    fontWeight: '600',
  },
  overrideIndicator: {
    position: 'absolute',
    bottom: 2,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: ACCENT,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    width: '90%',
    maxWidth: 400,
    borderWidth: 1,
    borderColor: CARD_BORDER,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: DS.textPrimary,
    flex: 1,
    ...Rtl.text,
  },
  rangePickerContainer: {
    gap: 16,
    marginBottom: 20,
    alignSelf: 'stretch',
  },
  rangeLabel: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 8,
    alignSelf: 'stretch',
    color: DS.textPrimary,
    ...Rtl.text,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
    alignSelf: 'stretch',
    justifyContent: 'flex-start',
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'flex-end',
  },
  modalButtonCancel: {
    backgroundColor: CHIP_IDLE_BG,
  },
  modalButtonConfirm: {
    backgroundColor: ACCENT,
  },
  modalButtonCancelText: {
    color: DS.textPrimary,
    alignSelf: 'stretch',
    ...Rtl.text,
  },
  modalButtonConfirmText: {
    color: '#fff',
    fontWeight: '600',
    alignSelf: 'stretch',
    ...Rtl.text,
  },
});
