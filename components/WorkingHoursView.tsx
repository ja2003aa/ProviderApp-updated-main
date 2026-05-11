import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, Alert, ScrollView, Modal, StyleSheet, FlatList, TouchableWithoutFeedback, Platform } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { fromMinutes, toMinutes, toLocalISODate } from '../lib/time';
import { isValidRanges } from '../lib/validation';
import { availabilityApi } from '../lib/availability/mock';
import type { WorkingTemplate, DayOverride, TimeRange } from '../lib/availability';
import { Ionicons } from '@expo/vector-icons';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isSameMonth, addMonths, subMonths, startOfWeek, endOfWeek, isToday } from 'date-fns';
import { ar } from 'date-fns/locale';
import { useAuth } from '../context/AuthContext';
import { usePermissions } from '../hooks/usePermissions';
import { providerFirebaseApi as providerApi } from '../lib/provider/firebase-provider-api';
import type { ProviderProfile } from '../lib/provider/types';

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

const SAMPLE_EMPLOYEES: Employee[] = [
  { id: '1', name: 'فاطمة أحمد' },
  { id: '2', name: 'مريم علي' },
  { id: '3', name: 'نورا محمد' },
  { id: '4', name: 'سارة خالد' },
];

type Mode = 'weekly' | 'specific-dates';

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

  // Specific dates mode state
  const [selectedDates, setSelectedDates] = useState<Set<string>>(new Set());
  const [rangeStart, setRangeStart] = useState<Date | null>(null);
  const [rangeEnd, setRangeEnd] = useState<Date | null>(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [dateOverrides, setDateOverrides] = useState<Map<string, DayOverride>>(new Map());
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [editingSlots, setEditingSlots] = useState<TimeRange[]>([]);
  const [showRangePicker, setShowRangePicker] = useState(false);
  const [editingDateHadOverride, setEditingDateHadOverride] = useState(false); // لتتبع ما إذا كان التاريخ له override مسبق
  const [showEmployeeDropdown, setShowEmployeeDropdown] = useState(false);
  
  // Maximum booking period settings (للآدمن فقط)
  const [maxBookingPeriodType, setMaxBookingPeriodType] = useState<"months" | "custom" | null>(null);
  const [maxBookingMonths, setMaxBookingMonths] = useState<number>(1);
  const [maxBookingDate, setMaxBookingDate] = useState<Date | null>(null);
  const [showMaxBookingDatePicker, setShowMaxBookingDatePicker] = useState(false);
  const [showMonthsDropdown, setShowMonthsDropdown] = useState(false);
  const [profile, setProfile] = useState<ProviderProfile | null>(null);

  useEffect(() => {
    if (isAllEmployees) return;
    (async () => {
      if (mode === 'weekly') {
        const tpl = await availabilityApi.getWorkingTemplate(selectedEmployeeId);
        setWeekly(tpl.weekly);
        setTimezone(tpl.timezone || 'Asia/Riyadh');
      } else {
        // Load all overrides for this employee
        const overrides = await availabilityApi.getAllOverrides(selectedEmployeeId);
        const overridesMap = new Map<string, DayOverride>();
        overrides.forEach(override => {
          overridesMap.set(override.date, override);
        });
        setDateOverrides(overridesMap);
        setSelectedDates(new Set(overrides.map(o => o.date)));
      }
    })();
  }, [selectedEmployeeId, isAllEmployees, mode]);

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
    
    if (isAllEmployees) {
      await Promise.all(
        SAMPLE_EMPLOYEES.map(emp => 
          availabilityApi.saveWorkingTemplate(emp.id, { timezone, weekly, updatedAt: Date.now() } as WorkingTemplate)
        )
      );
      Alert.alert('تم الحفظ', 'تم تحديث ساعات العمل لجميع الخبيرات.');
    } else {
      await availabilityApi.saveWorkingTemplate(selectedEmployeeId, { timezone, weekly, updatedAt: Date.now() } as WorkingTemplate);
      Alert.alert('تم الحفظ', `تم تحديث ساعات العمل لـ ${SAMPLE_EMPLOYEES.find(e => e.id === selectedEmployeeId)?.name || 'الخبيرة'}.`);
    }
    
    if ((global as any).onWorkingHoursSaved) {
      (global as any).onWorkingHoursSaved();
    }
  };

  // Specific dates mode functions
  const toggleDateSelection = (date: Date) => {
    const iso = toLocalISODate(date);
    const newSelected = new Set(selectedDates);
    if (newSelected.has(iso)) {
      // إذا كان التاريخ محدد مسبقاً، افتح modal التعديل
      openDateEditor(iso);
    } else {
      // إذا كان تاريخ جديد، أضفه وافتح modal لتحديد ساعات العمل
      newSelected.add(iso);
      setSelectedDates(newSelected);
      // افتح modal تلقائياً لتحديد ساعات العمل
      setTimeout(() => {
        openDateEditor(iso);
      }, 100);
    }
  };

  const applyRangeSelection = () => {
    if (!rangeStart || !rangeEnd) return;
    const dates = eachDayOfInterval({ start: rangeStart, end: rangeEnd });
    const newSelected = new Set(selectedDates);
    dates.forEach(date => {
      newSelected.add(toLocalISODate(date));
    });
    setSelectedDates(newSelected);
    setRangeStart(null);
    setRangeEnd(null);
    setShowRangePicker(false);
    
    // بعد اختيار الفترة، افتح modal لتحديد ساعات العمل للتاريخ الأول
    if (dates.length > 0) {
      const firstDate = toLocalISODate(dates[0]);
      setTimeout(() => {
        openDateEditor(firstDate);
      }, 200);
    }
  };

  const openDateEditor = async (date: string) => {
    const override = dateOverrides.get(date);
    const hadOverride = !!override && !!override.slots;
    setEditingDateHadOverride(hadOverride);
    
    if (override && override.slots) {
      setEditingSlots([...override.slots]);
    } else {
      setEditingSlots([{ startMins: 9 * 60, endMins: 17 * 60 }]);
    }
    setEditingDate(date);
  };

  const saveDateOverride = async (date: string, applyToAllSelected: boolean = false) => {
    if (!isValidRanges(editingSlots)) {
      Alert.alert('ساعات غير صالحة', 'يرجى إصلاح التداخلات أو أوقات البداية/النهاية');
      return;
    }

    const override: DayOverride = {
      date,
      slots: editingSlots,
      updatedAt: Date.now(),
    };

    if (applyToAllSelected) {
      // تطبيق نفس ساعات العمل على جميع التواريخ المحددة
      const datesToApply = Array.from(selectedDates);
      for (const dateToApply of datesToApply) {
        const overrideToApply: DayOverride = {
          date: dateToApply,
          slots: editingSlots,
          updatedAt: Date.now(),
        };
        if (isAllEmployees) {
          await Promise.all(
            SAMPLE_EMPLOYEES.map(emp => availabilityApi.saveOverride(emp.id, overrideToApply))
          );
        } else {
          await availabilityApi.saveOverride(selectedEmployeeId, overrideToApply);
        }
        const newOverrides = new Map(dateOverrides);
        newOverrides.set(dateToApply, overrideToApply);
        setDateOverrides(newOverrides);
      }
      Alert.alert('تم الحفظ', `تم تطبيق ساعات العمل على ${datesToApply.length} تاريخ`);
    } else {
      // حفظ ساعات العمل للتاريخ المحدد فقط
      if (isAllEmployees) {
        await Promise.all(
          SAMPLE_EMPLOYEES.map(emp => availabilityApi.saveOverride(emp.id, override))
        );
      } else {
        await availabilityApi.saveOverride(selectedEmployeeId, override);
      }

      const newOverrides = new Map(dateOverrides);
      newOverrides.set(date, override);
      setDateOverrides(newOverrides);
    }
    
    setEditingDate(null);
    
    if ((global as any).onWorkingHoursSaved) {
      (global as any).onWorkingHoursSaved();
    }
  };

  const deleteDateOverride = async (date: string) => {
    if (isAllEmployees) {
      await Promise.all(
        SAMPLE_EMPLOYEES.map(emp => availabilityApi.deleteOverride(emp.id, date))
      );
    } else {
      await availabilityApi.deleteOverride(selectedEmployeeId, date);
    }

    const newOverrides = new Map(dateOverrides);
    newOverrides.delete(date);
    setDateOverrides(newOverrides);
    const newSelected = new Set(selectedDates);
    newSelected.delete(date);
    setSelectedDates(newSelected);
    
    if ((global as any).onWorkingHoursSaved) {
      (global as any).onWorkingHoursSaved();
    }
  };

  const addSlotToEditing = () => {
    const lastEnd = editingSlots.length > 0 ? editingSlots[editingSlots.length - 1].endMins : 9 * 60;
    setEditingSlots([...editingSlots, { startMins: lastEnd, endMins: Math.min(lastEnd + 60, 24 * 60) }]);
  };

  const updateEditingSlot = (idx: number, which: 'startMins' | 'endMins', v: Date) => {
    const updated = editingSlots.map((r, i) => (i === idx ? { ...r, [which]: toMinutes(v) } : r));
    setEditingSlots(updated);
  };

  const removeEditingSlot = (idx: number) => {
    setEditingSlots(editingSlots.filter((_, i) => i !== idx));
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
            <Ionicons name="chevron-back" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.calendarMonthText}>
            {format(currentMonth, 'MMMM yyyy', { locale: ar })}
          </Text>
          <TouchableOpacity onPress={() => setCurrentMonth(addMonths(currentMonth, 1))}>
            <Ionicons name="chevron-forward" size={24} color="#333" />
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
            const isSelected = selectedDates.has(iso);
            const isCurrentMonth = isSameMonth(date, currentMonth);
            const isTodayDate = isToday(date);
            const hasOverride = dateOverrides.has(iso);

            return (
              <TouchableOpacity
                key={idx}
                style={[
                  styles.calendarDay,
                  !isCurrentMonth && styles.calendarDayOtherMonth,
                  isSelected && styles.calendarDaySelected,
                  isTodayDate && styles.calendarDayToday,
                ]}
                onPress={() => toggleDateSelection(date)}
              >
                <Text
                  style={[
                    styles.calendarDayText,
                    !isCurrentMonth && styles.calendarDayTextOtherMonth,
                    isSelected && styles.calendarDayTextSelected,
                    isTodayDate && styles.calendarDayTextToday,
                  ]}
                >
                  {format(date, 'd')}
                </Text>
                {hasOverride && (
                  <View style={styles.overrideIndicator} />
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  };

  return (
    <>
    <ScrollView contentContainerStyle={{ padding: 16, writingDirection: 'rtl' as any }}>
      <Text style={{ fontSize: 20, fontWeight: '600', marginBottom: 8, textAlign: 'right' }}>ساعات العمل</Text>
      
      {/* Employee Selector */}
      <View style={{ marginBottom: 16 }}>
        <Text style={{ fontSize: 14, fontWeight: '500', marginBottom: 8, textAlign: 'right' }}>اختر الخبيرة:</Text>
        {isAdmin ? (
          // للآدمن: قائمة منسدلة كاملة
          <View style={{ position: 'relative' }}>
            <TouchableOpacity
              onPress={() => setShowEmployeeDropdown(!showEmployeeDropdown)}
            style={{
              paddingVertical: 12,
              paddingHorizontal: 16,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: '#ddd',
              backgroundColor: '#fff',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Text style={{ textAlign: 'right', color: '#333', fontSize: 16 }}>
              {isAllEmployees 
                ? 'جميع الخبيرات' 
                : SAMPLE_EMPLOYEES.find(e => e.id === selectedEmployeeId)?.name || 'اختر الخبيرة'}
            </Text>
            <Ionicons 
              name={showEmployeeDropdown ? "chevron-up" : "chevron-down"} 
              size={20} 
              color="#666" 
            />
          </TouchableOpacity>
          
          {showEmployeeDropdown && (
            <View style={{
              position: 'absolute',
              top: '100%',
              right: 0,
              left: 0,
              marginTop: 4,
              backgroundColor: '#fff',
              borderRadius: 12,
              borderWidth: 1,
              borderColor: '#ddd',
              maxHeight: 200,
              zIndex: 1000,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.1,
              shadowRadius: 4,
              elevation: 5,
            }}>
              <FlatList
                data={[
                  { id: 'all', name: 'جميع الخبيرات' },
                  ...SAMPLE_EMPLOYEES
                ]}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => {
                  const isSelected = item.id === 'all' 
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
                      style={{
                        paddingVertical: 12,
                        paddingHorizontal: 16,
                        borderBottomWidth: 1,
                        borderBottomColor: '#f0f0f0',
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        backgroundColor: isSelected ? '#f0ecff' : '#fff',
                      }}
                    >
                      <Text style={{ 
                        textAlign: 'right', 
                        color: isSelected ? '#b499f2' : '#333',
                        fontWeight: isSelected ? '600' : '400',
                        fontSize: 16,
                      }}>
                        {item.name}
                      </Text>
                      {isSelected && (
                        <Ionicons name="checkmark-circle" size={20} color="#b499f2" />
                      )}
                    </TouchableOpacity>
                  );
                }}
                nestedScrollEnabled={true}
              />
            </View>
          )}
          </View>
        ) : (
          // للموظفة: عرض الاسم فقط (غير قابل للتعديل)
          <View style={{
            paddingVertical: 12,
            paddingHorizontal: 16,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: '#ddd',
            backgroundColor: '#f5f5f5',
            flexDirection: 'row',
            alignItems: 'center',
          }}>
            <Text style={{ textAlign: 'right', color: '#333', fontSize: 16 }}>
              {SAMPLE_EMPLOYEES.find(e => e.id === selectedEmployeeId)?.name || user?.name || 'الخبيرة'}
            </Text>
          </View>
        )}
      </View>
      
      {/* Backdrop to close dropdowns when clicking outside (للآدمن فقط) */}
      {isAdmin && (showEmployeeDropdown || showMonthsDropdown) && (
        <TouchableWithoutFeedback onPress={() => {
          setShowEmployeeDropdown(false);
          setShowMonthsDropdown(false);
        }}>
          <View style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 999,
          }} />
        </TouchableWithoutFeedback>
      )}

      {/* Maximum Booking Period Settings (للآدمن فقط) */}
      {isAdmin && (
        <View style={{ marginBottom: 24, padding: 16, backgroundColor: '#f9f9f9', borderRadius: 12, borderWidth: 1, borderColor: '#e0e0e0' }}>
          <Text style={{ fontSize: 16, fontWeight: '600', marginBottom: 12, textAlign: 'right' }}>
            الفترة القصوى المتاحة للحجز
          </Text>
          <Text style={{ fontSize: 12, color: '#666', marginBottom: 16, textAlign: 'right' }}>
            حددي الفترة القصوى التي يمكن للعملاء الحجز خلالها. المواعيد بعد هذه الفترة ستكون محجوبة حتى يتم تحديد ساعات العمل لها.
          </Text>
          
          {/* Period Type Selection */}
          <View style={{ marginBottom: 16 }}>
            <Text style={{ fontSize: 14, fontWeight: '500', marginBottom: 8, textAlign: 'right' }}>نوع الفترة:</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                onPress={() => setMaxBookingPeriodType('months')}
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  paddingHorizontal: 16,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: maxBookingPeriodType === 'months' ? '#b499f2' : '#ddd',
                  backgroundColor: maxBookingPeriodType === 'months' ? '#f0ecff' : '#fff',
                  alignItems: 'center',
                }}
              >
                <Text style={{ 
                  color: maxBookingPeriodType === 'months' ? '#b499f2' : '#333',
                  fontWeight: maxBookingPeriodType === 'months' ? '600' : '400',
                }}>
                  بعد عدد من الأشهر
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setMaxBookingPeriodType('custom')}
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  paddingHorizontal: 16,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: maxBookingPeriodType === 'custom' ? '#b499f2' : '#ddd',
                  backgroundColor: maxBookingPeriodType === 'custom' ? '#f0ecff' : '#fff',
                  alignItems: 'center',
                }}
              >
                <Text style={{ 
                  color: maxBookingPeriodType === 'custom' ? '#b499f2' : '#333',
                  fontWeight: maxBookingPeriodType === 'custom' ? '600' : '400',
                }}>
                  تاريخ محدد
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Months Selection */}
          {maxBookingPeriodType === 'months' && (
            <View style={{ marginBottom: 16 }}>
              <Text style={{ fontSize: 14, fontWeight: '500', marginBottom: 8, textAlign: 'right' }}>عدد الأشهر:</Text>
              <View style={{ position: 'relative' }}>
                <TouchableOpacity
                  onPress={() => setShowMonthsDropdown(!showMonthsDropdown)}
                  style={{
                    paddingVertical: 12,
                    paddingHorizontal: 16,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: '#ddd',
                    backgroundColor: '#fff',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <Text style={{ textAlign: 'right', color: '#333', fontSize: 16 }}>
                    {maxBookingMonths} {maxBookingMonths === 1 ? 'شهر' : 'أشهر'}
                  </Text>
                  <Ionicons 
                    name={showMonthsDropdown ? "chevron-up" : "chevron-down"} 
                    size={20} 
                    color="#666" 
                  />
                </TouchableOpacity>
                
                {showMonthsDropdown && (
                  <View style={{
                    position: 'absolute',
                    top: '100%',
                    right: 0,
                    left: 0,
                    marginTop: 4,
                    backgroundColor: '#fff',
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: '#ddd',
                    maxHeight: 200,
                    zIndex: 1000,
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.1,
                    shadowRadius: 4,
                    elevation: 5,
                  }}>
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
                            style={{
                              paddingVertical: 12,
                              paddingHorizontal: 16,
                              borderBottomWidth: 1,
                              borderBottomColor: '#f0f0f0',
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              backgroundColor: isSelected ? '#f0ecff' : '#fff',
                            }}
                          >
                            <Text style={{ 
                              textAlign: 'right', 
                              color: isSelected ? '#b499f2' : '#333',
                              fontWeight: isSelected ? '600' : '400',
                              fontSize: 16,
                            }}>
                              {item} {item === 1 ? 'شهر' : 'أشهر'}
                            </Text>
                            {isSelected && (
                              <Ionicons name="checkmark-circle" size={20} color="#b499f2" />
                            )}
                          </TouchableOpacity>
                        );
                      }}
                      nestedScrollEnabled={true}
                    />
                  </View>
                )}
              </View>
            </View>
          )}

          {/* Custom Date Selection */}
          {maxBookingPeriodType === 'custom' && (
            <View style={{ marginBottom: 16 }}>
              <Text style={{ fontSize: 14, fontWeight: '500', marginBottom: 8, textAlign: 'right' }}>التاريخ المحدد:</Text>
              <TouchableOpacity
                onPress={() => setShowMaxBookingDatePicker(true)}
                style={{
                  paddingVertical: 12,
                  paddingHorizontal: 16,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: '#ddd',
                  backgroundColor: '#fff',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Text style={{ textAlign: 'right', color: '#333', fontSize: 16 }}>
                  {maxBookingDate 
                    ? format(maxBookingDate, 'EEEE، d MMMM yyyy', { locale: ar })
                    : 'اختر التاريخ'}
                </Text>
                <Ionicons name="calendar-outline" size={20} color="#666" />
              </TouchableOpacity>
            </View>
          )}

          {/* Save Button */}
          {maxBookingPeriodType && (
            <TouchableOpacity
              onPress={async () => {
                try {
                  const updates: Partial<ProviderProfile> = {
                    maxBookingPeriodType,
                    maxBookingMonths: maxBookingPeriodType === 'months' ? maxBookingMonths : null,
                    maxBookingDate: maxBookingPeriodType === 'custom' && maxBookingDate ? toLocalISODate(maxBookingDate) : null,
                  };
                  await providerApi.updateProfile(updates);
                  Alert.alert('تم الحفظ', 'تم تحديث إعدادات الفترة القصوى للحجز بنجاح.');
                } catch (error) {
                  console.error('Error saving max booking period:', error);
                  Alert.alert('خطأ', 'فشل حفظ الإعدادات. يرجى المحاولة مرة أخرى.');
                }
              }}
              style={{
                paddingVertical: 12,
                paddingHorizontal: 16,
                borderRadius: 12,
                backgroundColor: '#b499f2',
                alignItems: 'center',
              }}
            >
              <Text style={{ color: '#fff', fontWeight: '600', fontSize: 16 }}>حفظ الإعدادات</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Mode Toggle */}
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
        <TouchableOpacity
          onPress={() => setMode('weekly')}
          style={{
            flex: 1,
            paddingVertical: 12,
            paddingHorizontal: 16,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: mode === 'weekly' ? '#b499f2' : '#ddd',
            backgroundColor: mode === 'weekly' ? '#f0ecff' : '#fff',
            alignItems: 'center',
          }}
        >
          <Text style={{ color: mode === 'weekly' ? '#b499f2' : '#333', fontWeight: mode === 'weekly' ? '600' : '400' }}>
            أسبوعي
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setMode('specific-dates')}
          style={{
            flex: 1,
            paddingVertical: 12,
            paddingHorizontal: 16,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: mode === 'specific-dates' ? '#b499f2' : '#ddd',
            backgroundColor: mode === 'specific-dates' ? '#f0ecff' : '#fff',
            alignItems: 'center',
          }}
        >
          <Text style={{ color: mode === 'specific-dates' ? '#b499f2' : '#333', fontWeight: mode === 'specific-dates' ? '600' : '400' }}>
            تواريخ محددة
          </Text>
        </TouchableOpacity>
      </View>

      {mode === 'weekly' ? (
        <>
          <Text style={{ marginBottom: 12, textAlign: 'right' }}>المنطقة الزمنية: {timezone}</Text>

          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 12, justifyContent: 'flex-start' }}>
            {DAYS.map((d) => (
              <TouchableOpacity
                key={d}
                onPress={() => setActiveDay(d)}
                style={{
                  paddingVertical: 8,
                  paddingHorizontal: 12,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: '#ddd',
                  backgroundColor: activeDay === d ? '#eee' : '#fff',
                }}
              >
                <Text style={{ textAlign: 'right' }}>{DAY_LABELS[d]}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={{ gap: 12 }}>
            <TouchableOpacity
              onPress={() => toggleDayOff(activeDay)}
              style={{
                padding: 12,
                borderWidth: 1,
                borderColor: (weekly[activeDay] || []).length === 0 ? '#d32f2f' : '#4caf50',
                borderRadius: 12,
                backgroundColor: (weekly[activeDay] || []).length === 0 ? '#ffebee' : '#e8f5e9',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Text style={{ textAlign: 'right', color: (weekly[activeDay] || []).length === 0 ? '#d32f2f' : '#4caf50', fontWeight: '600' }}>
                {(weekly[activeDay] || []).length === 0 ? 'يوم إجازة' : 'يوم عمل'}
              </Text>
              <Text style={{ fontSize: 12, color: '#666' }}>
                اضغطي للتبديل
              </Text>
            </TouchableOpacity>

            {(weekly[activeDay] || []).map((r, idx) => (
              <View key={idx} style={{ borderWidth: 1, borderColor: '#eee', borderRadius: 12, padding: 12 }}>
                <Text style={{ textAlign: 'right' }}>فترة {idx + 1}</Text>
                <View style={{ flexDirection: 'row', gap: 12, marginTop: 8, alignItems: 'center', justifyContent: 'flex-start' }}>
                  <View style={{ flex: 1, alignItems: 'flex-end' }}>
                    <Text style={{ textAlign: 'right' }}>البدء</Text>
                    <DateTimePicker
                      mode="time"
                      value={fromMinutes(r.startMins)}
                      onChange={(_, d) => d && updateInterval(activeDay, idx, 'startMins', d)}
                    />
                  </View>
                  <View style={{ flex: 1, alignItems: 'flex-end' }}>
                    <Text style={{ textAlign: 'right' }}>النهاية</Text>
                    <DateTimePicker
                      mode="time"
                      value={fromMinutes(r.endMins)}
                      onChange={(_, d) => d && updateInterval(activeDay, idx, 'endMins', d)}
                    />
                  </View>
                  <TouchableOpacity onPress={() => removeInterval(activeDay, idx)}>
                    <Text>🗑️</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}

            {(weekly[activeDay] || []).length > 0 && (
              <TouchableOpacity
                onPress={() => addInterval(activeDay)}
                style={{ padding: 12, borderWidth: 1, borderColor: '#ddd', borderRadius: 12, alignItems: 'center', alignSelf: 'flex-end' }}
              >
                <Text style={{ textAlign: 'right' }}>+ إضافة فترة</Text>
              </TouchableOpacity>
            )}

            <View style={{ flexDirection: 'row', gap: 12, marginTop: 8, justifyContent: 'flex-end' }}>
              <TouchableOpacity
                onPress={() => copyToAllDays(activeDay)}
                style={{ padding: 12, borderWidth: 1, borderColor: '#ddd', borderRadius: 12 }}
              >
                <Text style={{ textAlign: 'right' }}>نسخ إلى جميع الأيام</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onSaveTemplate} style={{ padding: 12, backgroundColor: '#000', borderRadius: 12 }}>
                <Text style={{ color: '#fff', textAlign: 'right' }}>حفظ</Text>
              </TouchableOpacity>
            </View>
          </View>
        </>
      ) : (
        <>
          {/* Range Selection */}
          <View style={{ marginBottom: 16, gap: 8 }}>
            <TouchableOpacity
              onPress={() => setShowRangePicker(true)}
              style={{
                padding: 12,
                borderWidth: 1,
                borderColor: '#ddd',
                borderRadius: 12,
                backgroundColor: '#fff',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Text style={{ textAlign: 'right', color: '#333' }}>
                {rangeStart && rangeEnd
                  ? `${format(rangeStart, 'yyyy-MM-dd')} - ${format(rangeEnd, 'yyyy-MM-dd')}`
                  : 'اختر فترة (من تاريخ إلى تاريخ)'}
              </Text>
              <Ionicons name="calendar-outline" size={20} color="#666" />
            </TouchableOpacity>
            {rangeStart && rangeEnd && (
              <TouchableOpacity
                onPress={applyRangeSelection}
                style={{
                  padding: 12,
                  backgroundColor: '#b499f2',
                  borderRadius: 12,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: '#fff', fontWeight: '600' }}>تطبيق على الفترة</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Calendar */}
          {renderCalendar()}

          {/* Selected Dates List */}
          <View style={{ marginTop: 24 }}>
            <Text style={{ fontSize: 16, fontWeight: '600', marginBottom: 12, textAlign: 'right' }}>
              التواريخ المحددة ({selectedDates.size})
            </Text>
            {Array.from(selectedDates).sort().map((date) => {
              const override = dateOverrides.get(date);
              const dateObj = new Date(date + 'T00:00:00');
              return (
                <View
                  key={date}
                  style={{
                    borderWidth: 1,
                    borderColor: '#eee',
                    borderRadius: 12,
                    padding: 12,
                    marginBottom: 8,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ textAlign: 'right', fontWeight: '600', marginBottom: 4 }}>
                      {format(dateObj, 'EEEE، d MMMM yyyy', { locale: ar })}
                    </Text>
                    {override && override.slots ? (
                      <Text style={{ textAlign: 'right', color: '#666', fontSize: 12 }}>
                        {override.slots.map((slot, idx) => (
                          <Text key={idx}>
                            {format(fromMinutes(slot.startMins), 'HH:mm')} - {format(fromMinutes(slot.endMins), 'HH:mm')}
                            {idx < override.slots!.length - 1 ? '، ' : ''}
                          </Text>
                        ))}
                      </Text>
                    ) : (
                      <Text style={{ textAlign: 'right', color: '#999', fontSize: 12 }}>لم يتم تحديد ساعات العمل</Text>
                    )}
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      onPress={() => openDateEditor(date)}
                      style={{
                        padding: 8,
                        backgroundColor: '#f0ecff',
                        borderRadius: 8,
                      }}
                    >
                      <Ionicons name="create-outline" size={20} color="#b499f2" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => deleteDateOverride(date)}
                      style={{
                        padding: 8,
                        backgroundColor: '#ffebee',
                        borderRadius: 8,
                      }}
                    >
                      <Ionicons name="trash-outline" size={20} color="#d32f2f" />
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
            {selectedDates.size === 0 && (
              <Text style={{ textAlign: 'center', color: '#999', padding: 20 }}>
                لم يتم اختيار أي تواريخ بعد
              </Text>
            )}
          </View>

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
                    <Ionicons name="close" size={24} color="#333" />
                  </TouchableOpacity>
                </View>
                <View style={styles.rangePickerContainer}>
                  <View>
                    <Text style={styles.rangeLabel}>من تاريخ:</Text>
                    <DateTimePicker
                      mode="date"
                      value={rangeStart || new Date()}
                      onChange={(_, date) => date && setRangeStart(date)}
                    />
                  </View>
                  <View>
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
                    style={[styles.modalButton, { backgroundColor: '#f0f0f0' }]}
                  >
                    <Text style={{ color: '#333' }}>إلغاء</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={applyRangeSelection}
                    style={[styles.modalButton, { backgroundColor: '#b499f2' }]}
                    disabled={!rangeStart || !rangeEnd}
                  >
                    <Text style={{ color: '#fff', fontWeight: '600' }}>تطبيق</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>

          {/* Date Editor Modal */}
          <Modal
            visible={editingDate !== null}
            transparent={true}
            animationType="slide"
            onRequestClose={() => {
              // إذا كان التاريخ جديد (ليس له override مسبق)، أزلّه من القائمة المحددة
              if (editingDate && !editingDateHadOverride) {
                const newSelected = new Set(selectedDates);
                newSelected.delete(editingDate);
                setSelectedDates(newSelected);
              }
              setEditingDate(null);
            }}
          >
            <View style={styles.modalOverlay}>
              <View style={[styles.modalContent, { maxHeight: '80%' }]}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>
                    {editingDate ? format(new Date(editingDate + 'T00:00:00'), 'EEEE، d MMMM yyyy', { locale: ar }) : ''}
                  </Text>
                  <TouchableOpacity onPress={() => {
                    // إذا كان التاريخ جديد (ليس له override مسبق)، أزلّه من القائمة المحددة
                    if (editingDate && !editingDateHadOverride) {
                      const newSelected = new Set(selectedDates);
                      newSelected.delete(editingDate);
                      setSelectedDates(newSelected);
                    }
                    setEditingDate(null);
                  }}>
                    <Ionicons name="close" size={24} color="#333" />
                  </TouchableOpacity>
                </View>
                <ScrollView style={{ maxHeight: 400 }}>
                  <View style={{ gap: 12 }}>
                    {editingSlots.map((slot, idx) => (
                      <View key={idx} style={{ borderWidth: 1, borderColor: '#eee', borderRadius: 12, padding: 12 }}>
                        <Text style={{ textAlign: 'right', marginBottom: 8 }}>فترة {idx + 1}</Text>
                        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ textAlign: 'right', marginBottom: 4 }}>البدء</Text>
                            <DateTimePicker
                              mode="time"
                              value={fromMinutes(slot.startMins)}
                              onChange={(_, d) => d && updateEditingSlot(idx, 'startMins', d)}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={{ textAlign: 'right', marginBottom: 4 }}>النهاية</Text>
                            <DateTimePicker
                              mode="time"
                              value={fromMinutes(slot.endMins)}
                              onChange={(_, d) => d && updateEditingSlot(idx, 'endMins', d)}
                            />
                          </View>
                          <TouchableOpacity onPress={() => removeEditingSlot(idx)}>
                            <Ionicons name="trash-outline" size={20} color="#d32f2f" />
                          </TouchableOpacity>
                        </View>
                      </View>
                    ))}
                    <TouchableOpacity
                      onPress={addSlotToEditing}
                      style={{
                        padding: 12,
                        borderWidth: 1,
                        borderColor: '#ddd',
                        borderRadius: 12,
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ textAlign: 'right' }}>+ إضافة فترة</Text>
                    </TouchableOpacity>
                  </View>
                </ScrollView>
                {selectedDates.size > 1 && (
                  <TouchableOpacity
                    onPress={() => editingDate && saveDateOverride(editingDate, true)}
                    style={{
                      padding: 12,
                      backgroundColor: '#e8f5e9',
                      borderRadius: 12,
                      alignItems: 'center',
                      marginBottom: 12,
                    }}
                  >
                    <Text style={{ color: '#2e7d32', fontWeight: '600' }}>
                      تطبيق على جميع التواريخ المحددة ({selectedDates.size} تاريخ)
                    </Text>
                  </TouchableOpacity>
                )}
                <View style={styles.modalActions}>
                  <TouchableOpacity
                    onPress={() => {
                      // إذا كان التاريخ جديد (ليس له override مسبق)، أزلّه من القائمة المحددة
                      if (editingDate && !editingDateHadOverride) {
                        const newSelected = new Set(selectedDates);
                        newSelected.delete(editingDate);
                        setSelectedDates(newSelected);
                      }
                      setEditingDate(null);
                    }}
                    style={[styles.modalButton, { backgroundColor: '#f0f0f0' }]}
                  >
                    <Text style={{ color: '#333' }}>إلغاء</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => editingDate && saveDateOverride(editingDate)}
                    style={[styles.modalButton, { backgroundColor: '#b499f2' }]}
                  >
                    <Text style={{ color: '#fff', fontWeight: '600' }}>حفظ</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>

        </>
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
              <Ionicons name="close" size={24} color="#333" />
            </TouchableOpacity>
          </View>
          <View style={styles.rangePickerContainer}>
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
                style={[styles.modalButton, { backgroundColor: '#f0f0f0' }]}
              >
                <Text style={{ color: '#333' }}>إلغاء</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setShowMaxBookingDatePicker(false)}
                style={[styles.modalButton, { backgroundColor: '#b499f2' }]}
              >
                <Text style={{ color: '#fff', fontWeight: '600' }}>تأكيد</Text>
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
  calendarContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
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
    color: '#333',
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
    color: '#666',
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
    opacity: 0.3,
  },
  calendarDaySelected: {
    backgroundColor: '#f0ecff',
    borderWidth: 2,
    borderColor: '#b499f2',
  },
  calendarDayToday: {
    backgroundColor: '#fff3cd',
  },
  calendarDayText: {
    fontSize: 14,
    color: '#333',
  },
  calendarDayTextOtherMonth: {
    color: '#999',
  },
  calendarDayTextSelected: {
    color: '#b499f2',
    fontWeight: '600',
  },
  calendarDayTextToday: {
    color: '#856404',
    fontWeight: '600',
  },
  overrideIndicator: {
    position: 'absolute',
    bottom: 2,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#b499f2',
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
    color: '#333',
  },
  rangePickerContainer: {
    gap: 16,
    marginBottom: 20,
  },
  rangeLabel: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 8,
    textAlign: 'right',
    color: '#333',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
});
