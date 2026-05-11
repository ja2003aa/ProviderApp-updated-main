import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  FlatList,
  TouchableWithoutFeedback,
  ScrollView,
  Dimensions,
  Platform,
  LayoutAnimation,
  UIManager,
  Pressable,
  Linking,
  ActivityIndicator,
  I18nManager,
} from 'react-native';

// Enable layout animations on Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

/** Schedule + date nav: physical LTR row so time column stays on the right; Arabic text uses writingDirection where needed. */
const CALENDAR_LTR_ROW = { direction: 'ltr' as const };
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card, Button } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { addMinutes, isBefore, isAfter, isEqual, format, startOfDay, addHours, addMonths } from 'date-fns';
import { ar } from 'date-fns/locale';
import { Picker } from '@react-native-picker/picker';
import moment from 'moment-hijri';
import { useFonts, NotoNaskhArabic_400Regular, NotoNaskhArabic_500Medium, NotoNaskhArabic_600SemiBold, NotoNaskhArabic_700Bold } from '@expo-google-fonts/noto-naskh-arabic';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import * as Haptics from 'expo-haptics';
import { NotificationService } from '../../lib/services/NotificationService';
import WorkingHoursView from '../../components/WorkingHoursView';
import Popover from '../../components/Popover';
import { useLocalSearchParams, useFocusEffect } from 'expo-router';
import { clientsFirebaseApi } from '../../lib/clients/firebase-clients-api';
import type { ClientProfile } from '../../lib/clients/types';
import { calendarApi } from '../../lib/calendar/mock';
import { getBookingsFromFirestore, createBookingInFirestore, updateBookingStatus } from '../../lib/calendar/firebase';
import { useBookings } from '../../lib/calendar/useBookings';
import { providerFirebaseApi as providerApi } from '../../lib/provider/firebase-provider-api';
import type { ServiceWithDuration, ProviderProfile } from '../../lib/provider/types';
import { availabilityApi } from '../../lib/availability/mock';
import type { WorkingTemplate, TimeRange } from '../../lib/availability';
import { toMinutes, toLocalISODate } from '../../lib/time';
import { AppHeader, GlassModal } from '../../components/ui';
import { DesignSystem } from '../../utils/designSystem';
import { useAuth } from '../../context/AuthContext';
import { usePermissions } from '../../hooks/usePermissions';
import { authApi } from '../../lib/auth/mock';
import type { User } from '../../lib/auth/types';
import type { Employee, CalendarEvent, BookingStatus } from '../../types/calendar';
import { DraggableEvent } from '../../components/calendar/DraggableEvent';
import { StatusModal } from '../../components/calendar/StatusModal';
import { AppointmentCard } from '../../components/calendar/AppointmentCard';
import {
  buildManualBookingSlotDates,
  isMemberOffOnDate,
  teamMemberOffersService,
  toTeamMemberForBooking,
} from '../../lib/calendar/manualBookingHelpers';

/** تمرير نموذج «إضافة موعد» داخل النافذة المحدودة الارتفاع حتى يبقى شريط «إلغاء / إضافة» ظاهراً */
const ADD_APPOINTMENT_FORM_SCROLL_MAX = Math.max(
  280,
  Math.round(Dimensions.get('window').height * 0.72 - 150)
);

// Configure notification behavior (only if not in Expo Go)
if (Constants.appOwnership !== 'expo') {
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});
}


// Set up moment-hijri locale for proper Hijri date formatting
moment.locale('ar-sa-u-ca-islamic');



// Helper to get time string from Date in Arabic
const getTimeString = (date: Date) => {
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const period = hours >= 12 ? 'م' : 'ص'; // م for مساء (evening), ص for صباح (morning)
  const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
  
  // Include minutes in the display
  if (minutes === 0) {
    return `${displayHours} ${period}`;
  } else {
    return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
  }
};


// مصفوفة فارغة - المستخدم سيضيف المواعيد بنفسه
const initialEvents: CalendarEvent[] = [];

// Arabic type names
const getTypeName = (type?: string, serviceName?: string, providerServices?: ServiceWithDuration[]) => {
  // Priority 1: Use serviceName if provided (most accurate)
  if (serviceName) {
    return serviceName;
  }
  
  // Priority 2: Look up in providerServices if available
  if (providerServices && type) {
    const service = providerServices.find(s => s.id === type);
    if (service && service.name) {
      return service.name;
    }
  }
  
  // Priority 3: Use default mapping for standard types
  switch (type) {
    case 'makeup':
      return 'مكياج';
    case 'hair':
      return 'شعر';
    case 'nails':
      return 'أظافر';
    default:
      // If type exists but not in default mapping, return the type itself (might be a custom service)
      return type || 'أخرى';
  }
};

/**
 * Day/week columns use stylist.team[].id (e.g. team_…). Bookings may set providerId to a different
 * team id (customer app) while stylistId on the booking matches the employee’s Firebase uid.
 * Match on providerId === column id, or event.employeeId === team member linkedAuthUid, or legacy fallbacks.
 */
function eventMatchesEmployeeColumn(event: CalendarEvent, employee: Employee): boolean {
  const eventProviderId = (event as any).providerId as string | undefined;
  const eventEmployeeId = event.employeeId;
  const colId = employee.id;
  const linked = employee.linkedAuthUid;

  if (eventProviderId && eventProviderId === colId) return true;
  if (linked && eventEmployeeId && eventEmployeeId === linked) return true;
  if (eventEmployeeId && eventEmployeeId === colId) return true;
  if (!eventProviderId && eventEmployeeId) return true;
  return false;
}

/** أعمدة الجدول (يوم/أسبوع): صاحبة الحساب فقط — عمود واحد. */
function employeesForScheduleGrid(
  teamEmployees: Employee[],
  user: User,
  profile: { id: string; name: string }
): Employee[] {
  const uid = user.id;
  const initialsFrom = (name: string) =>
    name
      .split(/\s+/)
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .slice(0, 2) || '•';

  if (user.teamMemberId) {
    const only = teamEmployees.find((e) => e.id === user.teamMemberId);
    if (only) return [only];
  }
  if (user.employeeId) {
    const only =
      teamEmployees.find((e) => e.id === user.employeeId) ||
      teamEmployees.find((e) => e.linkedAuthUid === uid);
    if (only) return [only];
  }
  const ownerInTeam = teamEmployees.find((e) => e.id === profile.id);
  if (ownerInTeam) return [ownerInTeam];
  const linkedOwner = teamEmployees.find((e) => e.linkedAuthUid === uid);
  if (linkedOwner) return [linkedOwner];
  if (user.employeeId) {
    return [
      {
        id: user.employeeId,
        name: user.name?.trim() || profile.name,
        color: '#9884b4',
        initials: initialsFrom(user.name || profile.name),
        linkedAuthUid: uid,
      },
    ];
  }
  const displayName = profile.name?.trim() || 'صاحبة الحساب';
  return [
    {
      id: profile.id,
      name: displayName,
      color: '#9884b4',
      initials: initialsFrom(displayName),
      linkedAuthUid: uid,
    },
  ];
}

// Maximum number of employees visible at once in the day view
// REMOVED: MAX_VISIBLE_EMPLOYEES limit - show ALL employees from team array
// const MAX_VISIBLE_EMPLOYEES = 2;

// Custom Day View Component
const CustomDayView: React.FC<{
  events: CalendarEvent[];
  employees: Employee[];
  selectedDate: Date;
  displayDate: Date;
  calendarType: 'gregorian' | 'hijri';
  gregorianToHijri: (date: Date) => { year: number; month: number; day: number };
  getHijriMonthName: (date: Date) => string;
  getWesternMonthName: (date: Date) => string;
  onPressCell: (date: Date, employeeId?: string, event?: any) => void;
  cellRefs?: Map<string, React.RefObject<View>>;
  showPopoverForCell?: (cellRef: React.RefObject<View>, date: Date, employeeId?: string) => void;
  onPressEvent: (event: CalendarEvent) => void;
  onPreviousDay: () => void;
  onNextDay: () => void;
  onGoToToday: () => void;
  onShowDatePicker: () => void;
    onMoveEvent: (eventId: string, newStart: Date, newEnd: Date, newEmployeeId: string) => void;
    onDragStateChange: (isDragging: boolean) => void;
    isAnyEventDragging: boolean;
    draggingEventId: string | null;
    setDraggingEventId: (id: string | null) => void;
    isWithinWorkingHours: (time: Date, employeeId: string) => boolean; // Should be synchronous for rendering
    isDateBookable?: (date: Date, employeeId: string) => { allowed: boolean; reason?: string };
    onSearchPress?: () => void;
  }> = ({ events, employees, selectedDate, displayDate, calendarType, gregorianToHijri, getHijriMonthName, getWesternMonthName, onPressCell, onPressEvent, onPreviousDay, onNextDay, onGoToToday, onShowDatePicker, onMoveEvent, onDragStateChange, isAnyEventDragging, draggingEventId, setDraggingEventId, cellRefs, showPopoverForCell, isWithinWorkingHours, isDateBookable, onSearchPress }) => {
  
  // Helper function to normalize dates to local date string (YYYY-MM-DD) for comparison
  // This handles timezone issues by comparing dates in local timezone
  const getLocalDateString = (date: Date): string => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const day = date.getDate();
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  };
  
  const screenWidth = Dimensions.get('window').width;
  const columnWidth = employees.length > 0 ? (screenWidth - 60) / employees.length : screenWidth - 60;
  const displayEmployees = employees;

  // Refs to keep employee header row in sync with horizontal scroll of body
  const headerScrollRef = useRef<any>(null);
  const bodyHorizontalScrollRef = useRef<any>(null);

  
  // Generate time slots from 8 AM to 7 AM next day (24 hours) - 1 hour intervals
  const timeSlots: Date[] = [];
  for (let hour = 8; hour <= 23; hour++) {
    const timeSlot = new Date(selectedDate);
    timeSlot.setHours(hour, 0, 0, 0);
    timeSlots.push(timeSlot);
  }
  // Add hours 0-7 for the next day (midnight to 7 AM)
  for (let hour = 0; hour <= 7; hour++) {
    const nextDay = new Date(selectedDate);
    nextDay.setDate(nextDay.getDate() + 1);
    nextDay.setHours(hour, 0, 0, 0);
    timeSlots.push(nextDay);
  }

  // Helper: events for an employee for the selected day (used for absolute overlay)
  // CRITICAL: This function does NOT filter by bookingStatus - ALL appointments are shown
  // regardless of status (confirmed, cancelled, completed, etc.)
  const getEventsForEmployeeDay = (employee: Employee) => {
    const selectedDateString = getLocalDateString(selectedDate);
    return events.filter((event) => {
      if (!eventMatchesEmployeeColumn(event, employee)) return false;
      const eventStart = new Date(event.start);
      const eventDateString = getLocalDateString(eventStart);
      return eventDateString === selectedDateString;
    });
  };

  const getEventPosition = (start: Date, end: Date) => {
    const startMinutes = start.getHours() * 60 + start.getMinutes();
    const duration = (end.getTime() - start.getTime()) / (1000 * 60); // duration in minutes
    
    const top = ((startMinutes - 8 * 60) / 60) * 60; // 60 pixels per 1-hour slot, offset from 8 AM
    const height = (duration / 60) * 60;
    
    return { top, height };
  };


  // Calculate current time line position
  const getCurrentTimeLinePosition = () => {
    const now = new Date();
    const utcHours = now.getUTCHours();
    const utcMinutes = now.getUTCMinutes();
    let saudiHour = utcHours + 3;
    let saudiMinute = utcMinutes;
    if (saudiHour >= 24) {
      saudiHour -= 24;
    }
    const isToday =
      now.getUTCDate() === selectedDate.getDate() &&
      now.getUTCMonth() === selectedDate.getMonth() &&
      now.getUTCFullYear() === selectedDate.getFullYear();
    if (!isToday) return null;
    let positionInGrid: number;
    if (saudiHour >= 8) {
      positionInGrid = (saudiHour - 8) * 60 + saudiMinute;
    } else {
      positionInGrid = 16 * 60 + saudiHour * 60 + saudiMinute;
    }
    if (positionInGrid >= 0 && positionInGrid <= 24 * 60) {
      return positionInGrid;
    }
    return null;
  };

  const currentTimeLinePosition = getCurrentTimeLinePosition();


  return (
    <View style={styles.dayViewWrapper}>
      {/* Sticky Date Header */}
      <View style={[styles.stickyDateHeader, CALENDAR_LTR_ROW]}>
        <TouchableOpacity onPress={onPreviousDay} style={styles.dateNavButton}>
          <Ionicons name="chevron-back" size={22} color={DesignSystem.colors.calendarSecondary} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.dateDisplay} onPress={onShowDatePicker}>
          <Text style={styles.dateText}>
            {calendarType === 'gregorian' 
              ? `${displayDate.toLocaleDateString('ar-SA', { weekday: 'long' })} ${displayDate.getDate()} ${getWesternMonthName(displayDate)}`
              : (() => {
                  const hijriDate = gregorianToHijri(displayDate);
                  const dayName = displayDate.toLocaleDateString('ar-SA', { weekday: 'long' });
                  return `${dayName} ${hijriDate.day} ${getHijriMonthName(displayDate)}`;
                })()
            }
          </Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onNextDay} style={styles.dateNavButton}>
          <Ionicons name="chevron-forward" size={22} color={DesignSystem.colors.calendarSecondary} />
        </TouchableOpacity>
        <TouchableOpacity onPress={onGoToToday} style={styles.todayButton}>
          <Text style={styles.todayButtonText}>اليوم</Text>
        </TouchableOpacity>
        {onSearchPress && (
          <TouchableOpacity onPress={onSearchPress} style={styles.headerIcon}>
            <Ionicons name="search" size={22} color={DesignSystem.colors.calendarSecondary} />
          </TouchableOpacity>
        )}
      </View>

      {/* Sticky Employee Headers + fixed Time column */}
      <View style={[styles.stickyHeaderRow, CALENDAR_LTR_ROW]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          nestedScrollEnabled={true}
          scrollEnabled={false}
          contentContainerStyle={[styles.dayViewContainer, CALENDAR_LTR_ROW]}
          ref={headerScrollRef}
        >
          {/* Employee columns; row is LTR so time column stays on the right */}
          {displayEmployees.map((employee) => (
            <View key={employee.id} style={[styles.employeeColumn, { width: columnWidth }]}>
              {/* Employee header */}
              <View style={styles.employeeHeader}>
                <View style={styles.employeeTextContainer}>
                  <Text style={styles.employeeName}>{employee.name}</Text>
                </View>
              </View>
            </View>
          ))}
        </ScrollView>
        {/* Fixed time header */}
        <View style={styles.timeColumn}>
          <View style={styles.timeHeader} />
        </View>
      </View>

      {/* Scrollable Content: employees horizontally, time column fixed */}
      <View style={styles.scrollableContent}>
        <ScrollView
          showsVerticalScrollIndicator={true}
          nestedScrollEnabled={true}
          style={{ flex: 1 }}
          scrollEnabled={!isAnyEventDragging}
        >
          <View style={[styles.scrollableDayRow, CALENDAR_LTR_ROW]}>
            {/* Horizontal scroll for employees */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              nestedScrollEnabled={true}
              scrollEnabled={!isAnyEventDragging}
              ref={bodyHorizontalScrollRef}
              scrollEventThrottle={16}
              onScroll={(event) => {
                if (headerScrollRef.current) {
                  headerScrollRef.current.scrollTo({
                    x: event.nativeEvent.contentOffset.x,
                    y: 0,
                    animated: false,
                  });
                }
              }}
            >
              <View style={[styles.dayViewContainer, CALENDAR_LTR_ROW]}>
                {/* Employee columns; row is LTR so time column stays on the right */}
                {displayEmployees.map((employee, employeeIndex) => {
                  const employeeEvents = getEventsForEmployeeDay(employee);

                  return (
                    <View key={employee.id} style={[styles.employeeColumn, { width: columnWidth }]}>
                      {/* Empty space for sticky header */}
                      <View style={styles.employeeHeaderSpacer} />
                      
                      {/* Time slots for this employee (clickable cells) */}
                      {timeSlots.map((time, index) => {
                        // Check if date is bookable (max booking period check)
                        const dateBookable = isDateBookable ? isDateBookable(time, employee.id) : { allowed: true };
                        // isWithinWorkingHours should be synchronous for rendering (passed as isWithinWorkingHoursSync)
                        const inWorkingHours = isWithinWorkingHours(time, employee.id);
                        
                        // Time slot is available only if date is bookable AND within working hours
                        const isAvailable = dateBookable.allowed && inWorkingHours;
                        
                        return (
                          <TouchableOpacity
                            key={index}
                            ref={(ref) => {
                              const cellKey = `${employee.id}-${time.getTime()}`;
                              if (ref && cellRefs) {
                                cellRefs.set(cellKey, { current: ref });
                              }
                            }}
                            style={[
                              styles.employeeTimeSlot,
                              !isAvailable && styles.employeeTimeSlotDisabled,
                            ]}
                            onPress={() => {
                              if (!isAvailable) return;
                              onPressCell(time, employee.id);
                            }}
                            activeOpacity={isAvailable ? 0.7 : 1}
                            disabled={!isAvailable}
                          />
                        );
                      })}

                      {/* Absolute overlay for this employee's events */}
                      {employeeEvents.length > 0 && (
                        <View
                          pointerEvents="box-none"
                          style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                          }}
                        >
                          {employeeEvents.map((event) => {
                            const { top, height } = getEventPosition(
                              new Date(event.start),
                              new Date(event.end)
                            );

                            return (
                              <DraggableEvent
                                key={event.id}
                                event={event}
                                onMoveEvent={onMoveEvent}
                                onPressEvent={onPressEvent}
                                onDragStateChange={onDragStateChange}
                                draggingEventId={draggingEventId}
                                setDraggingEventId={setDraggingEventId}
                                employees={employees}
                              >
                                <View
                                  style={[
                                    {
                                      position: 'absolute',
                                      top,
                                      height,
                                      left: 4,
                                      right: 4,
                                      zIndex: 10,
                                      backgroundColor: DesignSystem.colors.calendarEventFill,
                                      borderLeftWidth: 4,
                                      borderLeftColor: DesignSystem.colors.primary,
                                      borderRadius: 8,
                                      paddingHorizontal: 8,
                                      paddingVertical: 6,
                                    },
                                  ]}
                                >
                                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 2 }}>
                                    <Text style={styles.eventTitle} numberOfLines={1}>
                                      {event.clientName && event.title 
                                        ? `${event.clientName} - ${event.title}${event.numberOfPeople && event.numberOfPeople > 1 ? ` (${event.numberOfPeople})` : ''}`
                                        : `${event.clientName || event.title || 'موعد'}${event.numberOfPeople && event.numberOfPeople > 1 ? ` (${event.numberOfPeople})` : ''}`}
                                    </Text>
                                    {event.serviceType === 'home' && (
                                      <View style={{ backgroundColor: '#4CAF50', paddingHorizontal: 4, paddingVertical: 1, borderRadius: 4 }}>
                                        <Text style={{ fontSize: 9, color: '#fff', fontFamily: 'NotoNaskhArabic_500Medium' }}>منزل</Text>
                                      </View>
                                    )}
                                    {event.serviceType === 'location' && (
                                      <View style={{ backgroundColor: '#2196F3', paddingHorizontal: 4, paddingVertical: 1, borderRadius: 4 }}>
                                        <Text style={{ fontSize: 9, color: '#fff', fontFamily: 'NotoNaskhArabic_500Medium' }}>موقع</Text>
                                      </View>
                                    )}
                                  </View>
                                  <Text style={styles.eventTime} numberOfLines={1}>
                                    {getTimeString(new Date(event.start))} - {getTimeString(new Date(event.end))}
                                  </Text>
                                </View>
                              </DraggableEvent>
                            );
                          })}
                        </View>
                      )}
                    </View>
                  );
                })}

                {/* Current time line indicator - positioned inside scrollable content */}
                {currentTimeLinePosition !== null && (
                  <View style={[styles.currentTimeLine, { 
                    top: currentTimeLinePosition,
                    left: 0,
                    right: 0
                  }]}>
                    <View style={styles.currentTimeLineDot} />
                  </View>
                )}
              </View>
            </ScrollView>

            {/* Fixed Time column on the right */}
            <View style={styles.timeColumn}>
              <View style={styles.timeHeaderSpacer} />
              {timeSlots.map((time, index) => (
                <View key={index} style={styles.timeSlot}>
                  <Text style={styles.timeText}>
                    {getTimeString(time)}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </ScrollView>
      </View>
    </View>
  );
};

// Custom Month View Component
const CustomMonthView: React.FC<{
  events: CalendarEvent[];
  selectedDate: Date;
  currentMonth: Date;
  calendarType: 'gregorian' | 'hijri';
  gregorianToHijri: (date: Date) => { year: number; month: number; day: number };
  getGregorianMonthName: (date: Date) => string;
  getHijriMonthLength: (year: number, month: number) => number;
  generateHijriMonthDays: (year: number, month: number) => Array<{ year: number; month: number; day: number }>;
  generateGregorianMonthDays: (year: number, month: number) => Date[];
  hijriCurrentMonth: { year: number; month: number };
  onPressCell: (date: Date, employeeId?: string, event?: any) => void;
  cellRefs?: Map<string, React.RefObject<View>>;
  showPopoverForCell?: (cellRef: React.RefObject<View>, date: Date, employeeId?: string) => void;
  onPressEvent: (event: CalendarEvent) => void;
  onPreviousMonth: () => void;
  onNextMonth: () => void;
  onPreviousYear: () => void;
  onNextYear: () => void;
  onGoToToday: () => void;
  onSearchPress?: () => void;
}> = ({ events, selectedDate, currentMonth, calendarType, gregorianToHijri, getGregorianMonthName, getHijriMonthLength, generateHijriMonthDays, generateGregorianMonthDays, hijriCurrentMonth, onPressCell, onPressEvent, onPreviousMonth, onNextMonth, onPreviousYear, onNextYear, onGoToToday, onSearchPress }) => {
    const screenWidth = Dimensions.get('window').width;
  const dayWidth = (screenWidth - 40) / 7; // 7 days


    // Arabic day names - Sunday to Saturday (RTL order for Saudi Arabia)
  const arabicDayNames = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

  // Hijri month names
  const hijriMonthNames = [
    'محرم', 'صفر', 'ربيع الأول', 'ربيع الثاني', 'جمادى الأولى', 'جمادى الآخرة',
    'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'
  ];

  const getHijriMonthName = (date: Date) => {
    const hijriDate = gregorianToHijri(date);
    return hijriMonthNames[hijriDate.month - 1];
  };



  // Get the first day of the month
  const firstDayOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
  // Get the last day of the month
  let lastDayOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);
  
  // Generate calendar days based on calendar type
  let monthDays = [];
  
  if (calendarType === 'hijri') {
    // Create proper Hijri calendar grid
    const hijriMonthLength = getHijriMonthLength(hijriCurrentMonth.year, hijriCurrentMonth.month);
    
    // Get the first day of the Hijri month as a Gregorian date
    const firstHijriDay = moment().iYear(hijriCurrentMonth.year).iMonth(hijriCurrentMonth.month - 1).iDate(1).toDate();
    
    // Get the day of week for the first day (0 = Sunday, 1 = Monday, etc.)
    const firstDayOfWeek = firstHijriDay.getDay();
    
    // Create a 6-week grid (42 days total)
    monthDays = [];
    
    // Add empty days before the first day of the month
    for (let i = 0; i < firstDayOfWeek; i++) {
      monthDays.push(null); // Empty slots
    }
    
    // Add all days of the Hijri month
    for (let day = 1; day <= hijriMonthLength; day++) {
      const hijriMoment = moment().iYear(hijriCurrentMonth.year).iMonth(hijriCurrentMonth.month - 1).iDate(day);
      monthDays.push(hijriMoment.toDate());
    }
    
    // Fill remaining slots to complete 6 weeks (42 days total)
    while (monthDays.length < 42) {
      monthDays.push(null); // Empty slots
    }
  } else {
    // Create proper Gregorian calendar grid (Sunday start for Saudi Arabia)
    const gregorianMonthLength = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate();
    
    // Get the first day of the Gregorian month
    const firstDayOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    
    // Get the day of week for the first day (0 = Sunday, 1 = Monday, etc.)
    // For Saudi Arabia: Sunday = 0, Monday = 1, etc.
    const firstDayOfWeek = firstDayOfMonth.getDay();
    
    // Create a 6-week grid (42 days total)
    monthDays = [];
    
    // Add empty days before the first day of the month
    for (let i = 0; i < firstDayOfWeek; i++) {
      monthDays.push(null); // Empty slots
    }
    
    // Add all days of the Gregorian month
    for (let day = 1; day <= gregorianMonthLength; day++) {
      monthDays.push(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day));
    }
    
    // Fill remaining slots to complete 6 weeks (42 days total)
    while (monthDays.length < 42) {
      monthDays.push(null); // Empty slots
    }
  }
  
  // Get events for a specific date
  // CRITICAL: This function does NOT filter by bookingStatus - ALL appointments are shown
  // regardless of status (confirmed, cancelled, completed, etc.)
  // Helper function to normalize dates to local date string (YYYY-MM-DD) for comparison
  const getLocalDateString = (d: Date): string => {
    const year = d.getFullYear();
    const month = d.getMonth();
    const day = d.getDate();
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  };
  
  const getEventsForDate = (date: Date) => {
    return events.filter(event => {
      const eventStart = new Date(event.start);
      
      // CRITICAL: Compare dates using local date strings to avoid timezone issues
      const eventDateString = getLocalDateString(eventStart);
      const dateString = getLocalDateString(date);
      
      const sameDate = eventDateString === dateString;
      
      return sameDate;
    });
  };
  
  // Check if date is in current month
  const isCurrentMonth = (date: Date) => {
    if (calendarType === 'gregorian') {
      return date.getMonth() === currentMonth.getMonth() &&
             date.getFullYear() === currentMonth.getFullYear();
    } else {
      // For Hijri calendar, check if the date falls within the current Hijri month
      const dateHijri = gregorianToHijri(date);
      return dateHijri.month === hijriCurrentMonth.month &&
             dateHijri.year === hijriCurrentMonth.year;
    }
  };
  
  // Check if date is today
  const isToday = (date: Date) => {
    if (calendarType === 'gregorian') {
      const today = new Date();
      return date.getDate() === today.getDate() &&
             date.getMonth() === today.getMonth() &&
             date.getFullYear() === today.getFullYear();
    } else {
      // For Hijri calendar, check if it's today's Hijri date
      const today = new Date();
      const todayHijri = gregorianToHijri(today);
      const dateHijri = gregorianToHijri(date);
      return dateHijri.day === todayHijri.day &&
             dateHijri.month === todayHijri.month &&
             dateHijri.year === todayHijri.year;
    }
  };

  return (
    <View style={styles.monthViewContainer}>
      {/* Month header with navigation */}
      <View style={[styles.monthHeader, CALENDAR_LTR_ROW]}>
        <TouchableOpacity onPress={onPreviousMonth} style={styles.dateNavButton}>
          <Ionicons name="chevron-back" size={22} color={DesignSystem.colors.calendarSecondary} />
        </TouchableOpacity>
        <Text style={styles.monthTitle}>
          {calendarType === 'gregorian' 
            ? `${getGregorianMonthName(currentMonth)} ${currentMonth.getFullYear()}`
            : `${hijriMonthNames[hijriCurrentMonth.month - 1]} ${hijriCurrentMonth.year}`
          }
        </Text>
        <TouchableOpacity onPress={onNextMonth} style={styles.dateNavButton}>
          <Ionicons name="chevron-forward" size={22} color={DesignSystem.colors.calendarSecondary} />
        </TouchableOpacity>
        <TouchableOpacity onPress={onGoToToday} style={styles.todayButton}>
          <Text style={styles.todayButtonText}>اليوم</Text>
        </TouchableOpacity>
        {onSearchPress && (
          <TouchableOpacity onPress={onSearchPress} style={styles.headerIcon}>
            <Ionicons name="search" size={22} color={DesignSystem.colors.calendarSecondary} />
          </TouchableOpacity>
        )}
      </View>
      
             {/* Day names header (RTL via I18nManager) */}
       <View style={[styles.monthDayNames, CALENDAR_LTR_ROW]}>
         {arabicDayNames.map((dayName, index) => (
           <View key={index} style={[styles.monthDayName, { width: dayWidth }]}>
             <Text style={styles.monthDayNameText}>{dayName}</Text>
           </View>
         ))}
       </View>
      
             {/* Month grid (RTL via I18nManager) */}
       <View style={styles.monthGrid}>
         {(() => {
           const weeks = [];
           for (let i = 0; i < monthDays.length; i += 7) {
             weeks.push(monthDays.slice(i, i + 7));
           }
           
           return weeks.map((week, weekIndex) => (
             <View key={weekIndex} style={[styles.monthWeek, CALENDAR_LTR_ROW]}>
               {week.map((date, dayIndex) => {
                 if (!date) {
                   // Empty slot - no borders for empty days
                   return (
                     <View key={dayIndex} style={[styles.monthDay, { width: dayWidth, borderWidth: 0 }]}>
                       <Text style={styles.monthDayNumber}></Text>
                     </View>
                   );
                 }
                 
                 const eventsForDate = getEventsForDate(date);
                 const isCurrentMonthDay = isCurrentMonth(date);
                 const isTodayDate = isToday(date);
                 const isSelectedDate = getLocalDateString(date) === getLocalDateString(selectedDate);
                 
                 // Get the Hijri day number for display
                 let displayDay = date.getDate();
                 if (calendarType === 'hijri') {
                   const dateHijri = gregorianToHijri(date);
                   displayDay = dateHijri.day;
                 }
                 
                 return (
                   <TouchableOpacity
                     key={dayIndex}
                     style={[
                       styles.monthDay,
                       { width: dayWidth },
                       !isCurrentMonthDay && styles.monthDayOther,
                       isSelectedDate && !isTodayDate && styles.monthDaySelected,
                       isTodayDate && styles.monthDayToday,
                     ]}
                     onPress={() => onPressCell(date)}
                     activeOpacity={0.7}
                   >
                     <Text style={[
                       styles.monthDayNumber,
                       !isCurrentMonthDay && styles.monthDayNumberOther,
                       isTodayDate && styles.monthDayNumberToday,
                       isSelectedDate && !isTodayDate && styles.monthDayNumberSelected,
                     ]}>
                       {displayDay}
                     </Text>
                     
                     {/* Events for this day */}
                     {eventsForDate.slice(0, 2).map((event, eventIndex) => (
                       <View key={eventIndex} style={styles.monthEvent}>
                         <Text style={styles.monthEventText} numberOfLines={1}>
                           {event.clientName && event.title 
                             ? `${event.clientName} - ${event.title}`
                             : event.clientName || event.title || 'موعد'}
                         </Text>
                       </View>
                     ))}
                     
                     {/* Show more events indicator */}
                     {eventsForDate.length > 2 && (
                       <Text style={styles.monthMoreEvents}>
                         +{eventsForDate.length - 2} أكثر
                       </Text>
                     )}
                   </TouchableOpacity>
                 );
               })}
             </View>
           ));
         })()}
       </View>
    </View>
  );
};

// Custom Week View Component
const CustomWeekView: React.FC<{
  events: CalendarEvent[];
  employees: Employee[];
  selectedDate: Date;
  displayDate: Date;
  calendarType: 'gregorian' | 'hijri';
  gregorianToHijri: (date: Date) => { year: number; month: number; day: number };
  getHijriMonthName: (date: Date) => string;
  getWesternMonthName: (date: Date) => string;
  onPressCell: (date: Date, employeeId?: string, event?: any) => void;
  cellRefs?: Map<string, React.RefObject<View>>;
  showPopoverForCell?: (cellRef: React.RefObject<View>, date: Date, employeeId?: string) => void;
  onPressEvent: (event: CalendarEvent) => void;
  onPreviousWeek: () => void;
  onNextWeek: () => void;
  onGoToToday: () => void;
  onShowDatePicker: () => void;
    onMoveEvent: (eventId: string, newStart: Date, newEnd: Date, newEmployeeId: string) => void;
    onDragStateChange: (isDragging: boolean) => void;
    isAnyEventDragging: boolean;
    draggingEventId: string | null;
    setDraggingEventId: (id: string | null) => void;
    onSearchPress?: () => void;
    isWithinWorkingHours?: (time: Date, employeeId: string) => boolean;
    isDateBookable?: (time: Date, employeeId: string) => { allowed: boolean; reason?: string };
  }> = ({ events, employees, selectedDate, displayDate, calendarType, gregorianToHijri, getHijriMonthName, getWesternMonthName, onPressCell, onPressEvent, onPreviousWeek, onNextWeek, onGoToToday, onShowDatePicker, onMoveEvent, onDragStateChange, isAnyEventDragging, draggingEventId, setDraggingEventId, cellRefs, showPopoverForCell, onSearchPress, isWithinWorkingHours, isDateBookable }) => {
  const screenWidth = Dimensions.get('window').width;
  const columnWidth = (screenWidth - 60) / 7; // 7 days for week view (time column is separate)
  
  // Generate time slots from 8 AM to 7 AM next day (24 hours) - 1 hour intervals
  const timeSlots: Date[] = [];
  for (let hour = 8; hour <= 23; hour++) {
    const timeSlot = new Date(selectedDate);
    timeSlot.setHours(hour, 0, 0, 0);
    timeSlots.push(timeSlot);
  }
  // Add hours 0-7 for the next day (midnight to 7 AM)
  for (let hour = 0; hour <= 7; hour++) {
    const nextDay = new Date(selectedDate);
    nextDay.setDate(nextDay.getDate() + 1);
    nextDay.setHours(hour, 0, 0, 0);
    timeSlots.push(nextDay);
  }

  // Generate week days based on calendar type
  const weekDays: Date[] = [];
  
  if (calendarType === 'hijri') {
    // For Hijri calendar, generate Hijri week days
    const today = new Date();
    const todayHijri = gregorianToHijri(today);
    
    // Get the current Hijri date and find the start of the week (Sunday)
    const currentHijriDate = gregorianToHijri(selectedDate);
    
    // Generate 7 days starting from Sunday of the current week
    for (let i = 0; i < 7; i++) {
      // Create a Gregorian date for each day of the week
      const weekDay = new Date(selectedDate);
      weekDay.setDate(weekDay.getDate() - weekDay.getDay() + i); // Sunday to Saturday
      weekDays.push(weekDay);
    }
  } else {
    // For Gregorian calendar, generate Gregorian week days
    const startOfWeek = new Date(selectedDate);
    startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay()); // Sunday
    
    for (let i = 0; i < 7; i++) {
      const day = new Date(startOfWeek);
      day.setDate(day.getDate() + i);
      weekDays.push(day);
    }
  }

  // Arabic day names - Sunday to Saturday (RTL order for Saudi Arabia)
  const arabicDayNames = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

  // Calculate current time line position for week view
  const getCurrentTimeLinePosition = () => {
    const now = new Date();
    const utcHours = now.getUTCHours();
    const utcMinutes = now.getUTCMinutes();
    let saudiHour = utcHours + 3;
    let saudiMinute = utcMinutes;
    if (saudiHour >= 24) {
      saudiHour -= 24;
    }
    let positionInGrid: number;
    if (saudiHour >= 8) {
      positionInGrid = (saudiHour - 8) * 60 + saudiMinute;
    } else {
      positionInGrid = (16 * 60) + (saudiHour * 60) + saudiMinute;
    }
    if (positionInGrid >= 0 && positionInGrid <= 24 * 60) {
      return positionInGrid;
    }
    return null;
  };

  const currentTimeLinePosition = getCurrentTimeLinePosition();



  // Find which day column is today
  const getTodayColumnIndex = () => {
    const now = new Date();
    const utcHours = now.getUTCHours();
    const utcMinutes = now.getUTCMinutes();
    
    // Convert to Saudi time (UTC+3)
    let saudiHour = utcHours + 3;
    let saudiMinute = utcMinutes;
    
    // Handle day change when crossing midnight
    if (saudiHour >= 24) {
      saudiHour -= 24;
    }
    
    const today = new Date(now.getTime() + 3 * 60 * 60 * 1000);
    for (let i = 0; i < weekDays.length; i++) {
      const weekDay = weekDays[i];
      if (
        weekDay.getDate() === today.getDate() &&
        weekDay.getMonth() === today.getMonth() &&
        weekDay.getFullYear() === today.getFullYear()
      ) {
        return i;
      }
    }
    return null;
  };

  const todayColumnIndex = getTodayColumnIndex();

  // Get events for a specific day, time, and employee with overlapping handling
  // CRITICAL: This function does NOT filter by bookingStatus - ALL appointments are shown
  // regardless of status (confirmed, cancelled, completed, etc.)
  const getEventsForDayAndTime = (day: Date, time: Date, employee: Employee) => {
    const eventsInDay = events.filter(event => {
      if (!eventMatchesEmployeeColumn(event, employee)) return false;
      
      const eventStart = new Date(event.start);
      
      // CRITICAL: Compare dates using local date strings to avoid timezone issues
      // Helper function to normalize dates to local date string (YYYY-MM-DD) for comparison
      const getLocalDateString = (d: Date): string => {
        const year = d.getFullYear();
        const month = d.getMonth();
        const dayNum = d.getDate();
        return `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      };
      
      const eventDateString = getLocalDateString(eventStart);
      const dayString = getLocalDateString(day);
      
      return eventDateString === dayString;
    });

    const slotStart = new Date(time);
    slotStart.setDate(day.getDate());
    slotStart.setMonth(day.getMonth());
    slotStart.setFullYear(day.getFullYear());
    const slotEnd = addMinutes(slotStart, 60);

    // Get all events that overlap with this time slot (already filtered by employeeId above)
    const eventsInSlot = eventsInDay.filter(event => {
      const eventStart = new Date(event.start);
      const eventEnd = new Date(event.end);
      return eventStart < slotEnd && eventEnd > slotStart;
    });

    if (eventsInSlot.length === 0) {
      return [];
    }

    // Group overlapping events by checking actual event overlap (not just slot overlap)
    const groupedEvents: CalendarEvent[][] = [];
    const processedEvents = new Set<string>();

    eventsInSlot.forEach(event => {
      if (processedEvents.has(event.id)) return;

      const eventStart = new Date(event.start);
      const eventEnd = new Date(event.end);

      // Find all events that actually overlap with this event (not just the slot)
      const overlappingEvents = eventsInSlot.filter(otherEvent => {
        if (otherEvent.id === event.id || processedEvents.has(otherEvent.id)) return false;
        
        const otherStart = new Date(otherEvent.start);
        const otherEnd = new Date(otherEvent.end);
        
        // Check if events actually overlap in time (not just in the slot)
        return otherStart < eventEnd && otherEnd > eventStart;
      });

      // Add current event to overlapping group
      const group = [event, ...overlappingEvents];
      groupedEvents.push(group);
      
      // Mark all events in this group as processed
      group.forEach(e => processedEvents.add(e.id));
    });

    return groupedEvents;
  };

  // Calculate event position and height for overlapping events
  const getEventStyle = (event: CalendarEvent, time: Date, groupIndex: number = 0, groupSize: number = 1) => {
    const eventStart = new Date(event.start);
    const eventEnd = new Date(event.end);
    const slotStart = new Date(time);
    
    const startMinutes = eventStart.getHours() * 60 + eventStart.getMinutes();
    const slotStartMinutes = slotStart.getHours() * 60 + slotStart.getMinutes();
    const duration = (eventEnd.getTime() - eventStart.getTime()) / (1000 * 60); // duration in minutes
    
    const top = ((startMinutes - slotStartMinutes) / 60) * 60; // 60 pixels per 1-hour slot
    const height = (duration / 60) * 60;
    
    // Calculate width and position for overlapping events
    const totalWidth = columnWidth - 8; // Account for padding
    const eventWidth = groupSize > 1 ? totalWidth / groupSize : totalWidth;
    const left = groupSize > 1 ? (groupIndex * eventWidth) + 4 : 4;
    
    return {
      position: 'absolute' as const,
      top,
      height,
      left,
      width: eventWidth - 2,
      backgroundColor: DesignSystem.colors.calendarEventFill,
      borderLeftWidth: 3,
      borderLeftColor: DesignSystem.colors.primary,
      borderRadius: 8,
      paddingHorizontal: 6,
      paddingVertical: 5,
      zIndex: groupSize > 1 ? groupIndex + 1 : 1,
    };
  };


  return (
    <View style={styles.dayViewWrapper}>
      {/* Sticky Date Header */}
      <View style={[styles.stickyDateHeader, CALENDAR_LTR_ROW]}>
        <TouchableOpacity onPress={onPreviousWeek} style={styles.dateNavButton}>
          <Ionicons name="chevron-back" size={22} color={DesignSystem.colors.calendarSecondary} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.dateDisplay} onPress={onShowDatePicker}>
          <Text style={styles.dateText}>
            {calendarType === 'gregorian' 
              ? `${displayDate.toLocaleDateString('ar-SA', { weekday: 'long' })} ${displayDate.getDate()} ${getWesternMonthName(displayDate)}`
              : (() => {
                  const hijriDate = gregorianToHijri(displayDate);
                  const dayName = displayDate.toLocaleDateString('ar-SA', { weekday: 'long' });
                  return `${dayName} ${hijriDate.day} ${getHijriMonthName(displayDate)}`;
                })()
            }
          </Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onNextWeek} style={styles.dateNavButton}>
          <Ionicons name="chevron-forward" size={22} color={DesignSystem.colors.calendarSecondary} />
        </TouchableOpacity>
        <TouchableOpacity onPress={onGoToToday} style={styles.todayButton}>
          <Text style={styles.todayButtonText}>اليوم</Text>
        </TouchableOpacity>
        {onSearchPress && (
          <TouchableOpacity onPress={onSearchPress} style={styles.headerIcon}>
            <Ionicons name="search" size={22} color={DesignSystem.colors.calendarSecondary} />
          </TouchableOpacity>
        )}
      </View>

      {/* Sticky Day Headers - Match the exact layout of scrollable content */}
      <View style={[styles.dayViewContainer, CALENDAR_LTR_ROW]}>
        {/* Day columns; LTR row keeps time column on the physical right */}
        {weekDays.map((day, dayIndex) => (
          <View key={dayIndex} style={[styles.employeeColumn, { width: columnWidth }]}>
            {/* Day header */}
            <View style={styles.employeeHeader}>
              <Text style={styles.employeeName}>
                {arabicDayNames[day.getDay()]}
              </Text>
              <Text style={styles.employeeInitials}>
                {calendarType === 'hijri' ? gregorianToHijri(day).day : day.getDate()}
              </Text>
            </View>
          </View>
        ))}
        
        {/* Time column (physical right via CALENDAR_LTR_ROW) */}
        <View style={styles.timeColumn}>
          <View style={styles.timeHeader} />
        </View>
      </View>

      {/* Scrollable Content */}
      <View style={styles.scrollableContent}>
        <ScrollView 
          horizontal={false}
          showsHorizontalScrollIndicator={false}
          nestedScrollEnabled={true}
        >
          <ScrollView 
            showsVerticalScrollIndicator={true}
            nestedScrollEnabled={true}
            style={{ flex: 1 }}
            scrollEnabled={!isAnyEventDragging}
          >
            <View style={[styles.dayViewContainer, CALENDAR_LTR_ROW]}>
              {/* Day columns; LTR row keeps time column on the physical right */}
              {weekDays.map((day, dayIndex) => (
                <View key={dayIndex} style={[styles.employeeColumn, { width: columnWidth }]}>
                  {/* Empty space for sticky header */}
                  <View style={styles.employeeHeaderSpacer} />
                  
                  {/* Time slots for this day */}
                  {timeSlots.map((time, index) => {
                    // تجميع مواعيد صاحبة الحساب (عمود واحد في الجدول) لهذا اليوم والوقت
                    const eventGroups = employees.map(employee => 
                      getEventsForDayAndTime(day, time, employee)
                    ).flat();

                    const effectiveEmployeeId = employees[0]?.id ?? '';
                    const slotDate = new Date(
                      day.getFullYear(),
                      day.getMonth(),
                      day.getDate(),
                      time.getHours(),
                      time.getMinutes(),
                      0,
                      0
                    );
                    const dateBookable = effectiveEmployeeId && isDateBookable
                      ? isDateBookable(slotDate, effectiveEmployeeId)
                      : { allowed: true };
                    const inWorkingHours =
                      effectiveEmployeeId && isWithinWorkingHours
                        ? isWithinWorkingHours(slotDate, effectiveEmployeeId)
                        : true;
                    const isAvailable = dateBookable.allowed && inWorkingHours;

                    return (
                      <TouchableOpacity
                        key={index}
                        ref={(ref) => {
                          const cellKey = `week-${day.getTime()}-${time.getTime()}`;
                          if (ref) {
                            cellRefs.set(cellKey, { current: ref });
                          }
                        }}
                        style={[
                          styles.employeeTimeSlot,
                          !isAvailable && styles.employeeTimeSlotDisabled,
                        ]}
                        onPress={() => {
                          if (!isAvailable) return;
                          onPressCell(slotDate, '');
                        }}
                        activeOpacity={isAvailable ? 0.7 : 1}
                        disabled={!isAvailable}
                      >
                        {eventGroups.map((eventGroup, groupIndex) => 
                          eventGroup.map((event, eventIndex) => (
                            <DraggableEvent
                              key={event.id}
                              event={event}
                              onMoveEvent={onMoveEvent}
                              onPressEvent={onPressEvent}
                              onDragStateChange={onDragStateChange}
                              draggingEventId={draggingEventId}
                              setDraggingEventId={setDraggingEventId}
                              employees={employees}
                            >
                              <View
                                style={[
                                  getEventStyle(event, time, eventIndex, eventGroup.length),
                                  {
                                    // بدون ظلال نص إضافية — وضوح كامل للنص
                                    shadowColor: 'transparent',
                                    shadowOffset: { width: 0, height: 0 },
                                    shadowOpacity: 0,
                                    shadowRadius: 0,
                                    elevation: 0,
                                  }
                                ]}
                            >
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 2 }}>
                                <Text style={styles.eventTitle} numberOfLines={1}>
                                  {event.clientName && event.title 
                                    ? `${event.clientName} - ${event.title}`
                                    : event.clientName || event.title || 'موعد'}
                                </Text>
                                {event.serviceType === 'home' && (
                                  <View style={{ backgroundColor: '#4CAF50', paddingHorizontal: 4, paddingVertical: 1, borderRadius: 4 }}>
                                    <Text style={{ fontSize: 9, color: '#fff', fontFamily: 'NotoNaskhArabic_500Medium' }}>منزل</Text>
                                  </View>
                                )}
                                {event.serviceType === 'location' && (
                                  <View style={{ backgroundColor: '#2196F3', paddingHorizontal: 4, paddingVertical: 1, borderRadius: 4 }}>
                                    <Text style={{ fontSize: 9, color: '#fff', fontFamily: 'NotoNaskhArabic_500Medium' }}>موقع</Text>
                                  </View>
                                )}
                              </View>
                              <Text style={styles.eventTime} numberOfLines={1}>
                                {getTimeString(new Date(event.start))} - {getTimeString(new Date(event.end))}
                              </Text>
                              </View>
                            </DraggableEvent>
                          ))
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
              
              
              
              {/* Current time line indicator - positioned inside scrollable content, only for today's column */}
              {currentTimeLinePosition !== null && todayColumnIndex !== null && (
                <View style={[styles.currentTimeLine, { 
                  top: currentTimeLinePosition,
                  left: todayColumnIndex * columnWidth, // Start at today's column
                  width: columnWidth, // Span the full width of the column
                  right: undefined // Remove right positioning
                }]}>
                  <View style={styles.currentTimeLineDot} />
                </View>
              )}
              
              {/* Time column - moved to the right */}
              <View style={styles.timeColumn}>
                <View style={styles.timeHeaderSpacer} />
                {timeSlots.map((time, index) => (
                  <View key={index} style={styles.timeSlot}>
                    <Text style={styles.timeText}>
                      {getTimeString(time)}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </ScrollView>
        </ScrollView>
      </View>
    </View>
  );
};

// Client Picker List — real salon clients from Firestore (same source as صفحة العملاء)
function ClientPickerList({
  stylistId,
  onSelect,
}: {
  stylistId: string | null;
  onSelect: (id: string, name: string) => void;
}) {
  const [list, setList] = useState<ClientProfile[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const normalizeArabicDigits = useCallback((input: string) => {
    const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
    return input.replace(/[٠-٩]/g, (d) => String(arabicDigits.indexOf(d)));
  }, []);

  useEffect(() => {
    let mounted = true;
    if (!stylistId) {
      setList([]);
      setLoading(false);
      setLoadError(null);
      return;
    }
    const normalizedQuery = normalizeArabicDigits(q);
    setLoading(true);
    setLoadError(null);
    clientsFirebaseApi
      .listClients(stylistId, { query: normalizedQuery })
      .then((res) => {
        if (mounted) {
          setList(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        console.error('ClientPickerList listClients:', err);
        if (mounted) {
          setList([]);
          setLoading(false);
          setLoadError('تعذر تحميل قائمة العملاء');
        }
      });
    return () => {
      mounted = false;
    };
  }, [q, stylistId, normalizeArabicDigits]);

  return (
    <View style={{ gap: 8 }}>
      <TextInput
        placeholder="ابحث بالاسم أو الجوال"
        style={[styles.input, { marginBottom: 8 }]}
        textAlign="right"
        value={q}
        onChangeText={setQ}
      />
      <ScrollView style={{ maxHeight: 400 }} showsVerticalScrollIndicator={true}>
        {!stylistId ? (
          <Text style={{ textAlign: 'center', color: '#999', padding: 20, fontFamily: 'NotoNaskhArabic_400Regular' }}>
            جاري تحميل بيانات الصالون…
          </Text>
        ) : loadError ? (
          <Text style={{ textAlign: 'center', color: '#c62828', padding: 20, fontFamily: 'NotoNaskhArabic_400Regular' }}>
            {loadError}
          </Text>
        ) : loading ? (
          <View style={{ paddingVertical: 24, alignItems: 'center' }}>
            <ActivityIndicator size="large" color="#9884b4" />
          </View>
        ) : list.length === 0 ? (
          <Text style={{ textAlign: 'center', color: '#999', padding: 20, fontFamily: 'NotoNaskhArabic_400Regular' }}>
            {q ? 'لا توجد نتائج' : 'لا يوجد عملاء'}
          </Text>
        ) : (
          list.map((c) => (
            <Pressable 
              key={c.id} 
              onPress={() => {
                if (c.isBlocked) {
                  Alert.alert(
                    "عميلة محظورة",
                    `${c.name} محظورة ولا يمكنها حجز مواعيد.\n\nيرجى إلغاء الحظر من صفحة العملاء أولاً.`,
                    [{ text: "حسناً" }]
                  );
                  return;
                }
                onSelect(c.id, c.name);
              }} 
              style={{ 
                paddingVertical: 14, 
                paddingHorizontal: 12, 
                borderBottomWidth: 1, 
                borderBottomColor: 'rgba(255, 255, 255, 0.06)',
                backgroundColor: c.isBlocked 
                  ? 'rgba(255, 235, 238, 0.75)' 
                  : 'rgba(255, 255, 255, 0.16)',
                opacity: c.isBlocked ? 0.9 : 1,
                borderRadius: 12,
                marginBottom: 6,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={{ fontSize: 16, fontFamily: 'NotoNaskhArabic_500Medium', color: c.isBlocked ? '#c62828' : '#111111' }}>
                      {c.name}
                    </Text>
                    {c.isBlocked && (
                      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(244, 67, 54, 0.15)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(244, 67, 54, 0.6)' }}>
                        <Ionicons name="ban" size={14} color="#ff5252" />
                        <Text style={{ fontSize: 11, color: '#ff5252', fontFamily: 'NotoNaskhArabic_600SemiBold', marginRight: 4 }}>
                          محظورة
                        </Text>
                      </View>
                    )}
                  </View>
                  {c.phone && (
                    <Text style={{ fontSize: 12, color: '#555555', marginTop: 4, fontFamily: 'NotoNaskhArabic_400Regular' }}>
                      {c.phone}
                    </Text>
                  )}
                </View>
              </View>
            </Pressable>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const CalendarScreen: React.FC = () => {
  // Load custom fonts
  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_500Medium,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  // Auth and permissions
  const { user } = useAuth();
  const { isAdmin, isExpert } = usePermissions();
  const currentEmployeeId = user?.employeeId || null;
  
  // Debug: Log user info when it changes
  useEffect(() => {
    console.log('👤 Calendar user changed:', {
      userId: user?.id,
      userName: user?.name,
      userRole: user?.role,
      employeeId: user?.employeeId,
      currentEmployeeId,
      isAdmin,
      isExpert,
    });
  }, [user, currentEmployeeId, isAdmin, isExpert]);

  // Global drag state to control scroll behavior
  const [isAnyEventDragging, setIsAnyEventDragging] = useState(false);
  const [draggingEventId, setDraggingEventId] = useState<string | null>(null);

  // استخدام useBookings مع تمرير isAdmin و providerId بشكل صحيح
  const { events, loading: bookingsLoading, error: bookingsError } = useBookings({
    isAdmin,
    providerId: !isAdmin && currentEmployeeId ? currentEmployeeId : null,
  });

  // Manual bookings that are cancelled should disappear from calendar UI.
  const visibleEvents = useMemo(() => {
    return events.filter((event) => {
      const isManualBooking =
        !event.orderFirestoreId &&
        (!!event.bookingDocumentId ? event.id === event.bookingDocumentId : true);
      const isCancelled = event.bookingStatus === 'cancelled_by_provider';
      return !(isManualBooking && isCancelled);
    });
  }, [events]);
  
  // معالجة الأخطاء من useBookings
  useEffect(() => {
    if (bookingsError) {
      console.error('❌ useBookings error:', bookingsError);
      Alert.alert('خطأ', `فشل تحميل البيانات: ${bookingsError.message || 'خطأ غير معروف'}`);
    }
  }, [bookingsError]);
  
  const [employees, setEmployees] = useState<Employee[]>([]); // Start with empty array - will load from Firestore
  const [workingHours, setWorkingHours] = useState<Map<string, WorkingTemplate>>(new Map());
  const [providerServices, setProviderServices] = useState<ServiceWithDuration[]>([]);
  const [providerProfile, setProviderProfile] = useState<ProviderProfile | null>(null);

  /** Prefer "makeup" when present; otherwise first configured service (avoids hard-coding missing ids). */
  const getDefaultServiceSpec = useCallback(() => {
    const makeup = providerServices.find((s) => s.id === 'makeup');
    const first = providerServices[0];
    const svc = makeup || first;
    return { type: svc?.id ?? 'other', durationMinutes: svc?.durationMinutes ?? 60 };
  }, [providerServices]);

  // Load provider profile and working hours
  const loadProviderProfile = async () => {
    try {
      const loadedProfile = await providerApi.getProfile();
      setProviderProfile(loadedProfile);
      
      console.log('✅ Loaded provider profile:', {
        bufferTimeMinutes: loadedProfile.bufferTimeMinutes,
        hasBufferTime: loadedProfile.bufferTimeMinutes !== undefined && loadedProfile.bufferTimeMinutes !== null,
        bufferTimeValue: loadedProfile.bufferTimeMinutes,
      });
      
      // Load provider services
      const services = loadedProfile.servicesWithDuration || [];
      setProviderServices(services);
      
      // Update newEvent end time based on default service duration × number of people
      const makeup = services.find((s) => s.id === 'makeup');
      const first = services[0];
      const defaultServiceDuration = (makeup || first)?.durationMinutes ?? 60;
      const numberOfPeople = newEvent.numberOfPeople || 1;
      const totalDurationMinutes = defaultServiceDuration * numberOfPeople;
      setNewEvent(prev => ({
        ...prev,
        end: addMinutes(prev.start, totalDurationMinutes),
      }));
    } catch (error) {
      console.error('Failed to load provider profile:', error);
    }
  };

  // Clear باقي حالة التقويم (عدا events التي تأتي من useBookings) عند تغيير المستخدم أو تسجيل الخروج
  useEffect(() => {
    if (!user) {
      console.log('⚠️ No user logged in - skipping data load');
      setEmployees([]);
      setProviderProfile(null);
      setProviderServices([]);
      setWorkingHours(new Map());
      return;
    }

    const loadData = async () => {
      try {
        // Load provider profile first to get providerId and user ID
        const loadedProfile = await providerApi.getProfile();
        const userId = loadedProfile.id; // This is the user/stylist ID (e.g., "bhpMweuj3KQlVIyX8J97TLzZvkn1")
        
        // CRITICAL: Load employees ONLY from providerProfile.team array
        // All employees are stored in stylist document -> team array
        // NO HARD-CODED DATA - everything comes from Firestore
        const teamMembers = loadedProfile.team || [];
        
        console.log('═══════════════════════════════════════════════════════');
        console.log('👥 LOADING EMPLOYEES FROM FIRESTORE (stylist.team array)');
        console.log('═══════════════════════════════════════════════════════');
        console.log('📋 Raw team array from Firestore:', {
          teamSize: teamMembers.length,
          teamArray: teamMembers,
          teamMembers: teamMembers.map(m => ({ 
            id: m.id, 
            name: m.name, 
            role: m.role,
            employeeRole: m.employeeRole,
          })),
        });
        
        if (teamMembers.length === 0) {
          console.warn('⚠️ WARNING: No team members found in Firestore!');
          console.warn('   Make sure you have added team members in stylist document -> team array');
        }
        
        // CRITICAL: ONLY use team array - DO NOT add provider automatically
        // Employees should ONLY come from stylist.team array
        // If provider wants to appear, they must be in team array
        
        // Convert team members to Employee format
        const teamEmployees: Employee[] = teamMembers.map((member: Record<string, unknown>) => {
          const employee: Employee = {
            id: String(member.id ?? ''),
            name: String(member.name ?? ''),
            color: '#9884b4',
            initials: String(member.name ?? '')
              .split(' ')
              .map((n) => n[0])
              .join('')
              .substring(0, 2) || 'م',
            linkedAuthUid:
              (typeof member.userId === 'string' && member.userId) ||
              (typeof member.authUid === 'string' && member.authUid) ||
              (typeof member.firebaseUid === 'string' && member.firebaseUid) ||
              (typeof member.linkedUserId === 'string' && member.linkedUserId) ||
              undefined,
          };
          console.log(`  ✅ Converted team member: ${member.name} (ID: ${member.id})`);
          return employee;
        });
        
        // CRITICAL: Remove duplicates by ID (in case team array has duplicates)
        const uniqueEmployees = teamEmployees.filter((emp, index, self) => {
          const firstIndex = self.findIndex(e => e.id === emp.id);
          if (index !== firstIndex) {
            console.warn(`⚠️ Found duplicate in team array: ${emp.name} (ID: ${emp.id}) - removing duplicate`);
            return false;
          }
          return true;
        });
        
        if (teamEmployees.length !== uniqueEmployees.length) {
          console.warn(`⚠️ Removed ${teamEmployees.length - uniqueEmployees.length} duplicate(s) from team array`);
        }
        
        const allEmployees = uniqueEmployees;
        const gridEmployees = employeesForScheduleGrid(allEmployees, user, {
          id: loadedProfile.id,
          name: loadedProfile.name,
        });

        console.log('✅ Calendar grid columns (account owner only):', {
          teamMembersCount: teamMembers.length,
          gridColumnCount: gridEmployees.length,
          columns: gridEmployees.map((e) => ({ id: e.id, name: e.name })),
        });
        console.log('═══════════════════════════════════════════════════════');

        setEmployees(gridEmployees);

        // قوالب ساعات العمل لكل عمود (مطلوبة لـ isDateBookable / إضافة موعد). كان الاشتراك القديم يحمّلها هنا ثم أُزيل دون بديل فبقي workingHours فارغاً.
        if (gridEmployees.length > 0) {
          try {
            const templates = await Promise.all(
              gridEmployees.map((emp) => availabilityApi.getWorkingTemplate(emp.id))
            );
            const hoursMap = new Map<string, WorkingTemplate>();
            gridEmployees.forEach((emp, idx) => {
              hoursMap.set(emp.id, templates[idx]);
            });
            setWorkingHours(hoursMap);
          } catch (whError) {
            console.warn('⚠️ Failed to load working hour templates:', whError);
          }
        } else {
          setWorkingHours(new Map());
        }
        
        // CRITICAL: Verify this profile belongs to the current logged-in user
        // The profile.id should match the user's ID or be linked to the user
        console.log('🏢 Loading bookings for provider/stylist:', {
          profileId: userId,
          profileName: loadedProfile.name,
          currentUserId: user.id,
          userStylistId: user.stylistId,
        });
        
        // CRITICAL: For admin users, show ALL bookings where stylistID matches
        // For non-admin, filter by providerId for security
        // IMPORTANT: Don't filter by providerId if user is admin - they should see all their bookings
        const providerId = isAdmin ? undefined : (user.stylistId || userId);
        
        // CRITICAL: Get ALL bookings where user's ID appears in either:
        // 1. stylistID field (user is the stylist/employee performing the service)
        // 2. userId field (user is the client who booked the appointment)
        // This ensures user sees all their appointments whether they're the provider or client
        // For admin: show all bookings where stylistID matches (regardless of providerId)
        // For non-admin: filter by providerId for security
        
        console.log('🔍 Fetching ALL bookings for user:', {
          userId: userId,
          providerId: providerId || '(none - admin mode, will fetch all bookings for this stylist)',
          isAdmin: isAdmin,
          currentUser: {
            id: user.id,
            name: user.name,
            role: user.role,
            stylistId: user.stylistId,
            employeeId: user.employeeId,
          },
          loadedProfile: {
            id: loadedProfile.id,
            name: loadedProfile.name,
          },
          note: isAdmin ? 'Admin mode: fetching all bookings for stylistID' : 'Will fetch bookings where user is stylist OR client',
        });
        
        // Use real-time subscription instead of one-time fetch
        console.log('═══════════════════════════════════════════════════════');
        console.log('🔴 SETTING UP REAL-TIME SUBSCRIPTION');
        console.log('═══════════════════════════════════════════════════════');
        
        // Store unsubscribe function in a ref so we can clean it up
        // IMPORTANT: stylistId is the provider/stylist where bookings are made
        // userId in bookings is the client who booked
        // We pass the stylistId (provider) to see bookings made at this location
        const stylistIdForQuery = user.stylistId || userId; // Use user.stylistId (team ID) or profile.id
        
        console.log('🔍 Subscription Parameters:');
        console.log('   user.id:', user.id);
        console.log('   user.stylistId:', user.stylistId);
        console.log('   loadedProfile.id:', userId);
        console.log('   stylistIdForQuery (used in query):', stylistIdForQuery);
        console.log('   providerId:', providerId || 'none (admin mode)');
        console.log('   isAdmin:', isAdmin);
        console.log('═══════════════════════════════════════════════════════');
        console.log('⚠️ IMPORTANT: Checking if bookings exist with different stylistId values...');
        console.log('   If appointments are added from user app, they should have stylistId =', stylistIdForQuery);
        console.log('   If appointments don\'t appear, check console logs for stylistId mismatch');
        console.log('═══════════════════════════════════════════════════════');
        
        // الأحداث الآن تأتي من useBookings، فلم نعد بحاجة للاشتراك اليدوي هنا
        console.log('ℹ️ Bookings are now provided by useBookings hook; skipping direct subscribeToBookings in calendar.');
        return;

        /*
        const unsubscribe = subscribeToBookings(
          stylistIdForQuery,
          async (bookings) => {
            console.log('═══════════════════════════════════════════════════════');
            console.log('📅 CALLBACK RECEIVED FROM REAL-TIME SUBSCRIPTION');
            console.log('═══════════════════════════════════════════════════════');
            console.log('📊 Bookings received:', bookings.length);
            
            // Log details of each booking to verify they match
            bookings.forEach((booking, index) => {
              console.log(`  Booking ${index + 1}:`, {
                orderId: booking.id,
                date: booking.start.toISOString().split('T')[0],
                time: booking.start.toLocaleTimeString(),
                employeeId: booking.employeeId,
                providerId: (booking as any).providerId,
                employeeName: (booking as any).employeeName,
                providerName: (booking as any).providerName,
                title: booking.title,
                serviceType: booking.serviceType,
                clientName: (booking as any).clientName,
              });
            });
            
            // CRITICAL DEBUG: Log employee matching info
            console.log('🔍 DEBUG: Employee matching check:');
            console.log('   Available employees:', employees.map(e => ({ id: e.id, name: e.name })));
            bookings.forEach((booking, index) => {
              const bookingProviderId = (booking as any).providerId;
              const bookingEmployeeId = booking.employeeId;
              const matchingEmployee = employees.find(e => 
                e.id === bookingProviderId || e.id === bookingEmployeeId
              );
              console.log(`   Booking ${index + 1} (${(booking as any).clientName || booking.title}):`, {
                bookingProviderId,
                bookingEmployeeId,
                matchesEmployee: matchingEmployee ? matchingEmployee.name : 'NO MATCH',
                matchingEmployeeId: matchingEmployee?.id,
              });
            });
        
            // Extract unique employee IDs from bookings and add them to employees list if not present
            const bookingEmployeeIds = new Set(bookings.map(b => b.employeeId).filter(Boolean));
            
            // Get employee names from bookings
            const anyEvent = bookings.find(b => (b as any).__employeeNameMap) as any;
            const bookingEmployeeNameMap = anyEvent?.__employeeNameMap as Map<string, string> | undefined;
            
            // Build employee name map from events directly
            const eventEmployeeNameMap = new Map<string, string>();
            bookings.forEach((event: any) => {
              if (event.employeeId && event.employeeName) {
                if (!eventEmployeeNameMap.has(event.employeeId)) {
                  eventEmployeeNameMap.set(event.employeeId, event.employeeName);
                }
              }
            });
            
            // CRITICAL: DO NOT add employees from bookings!
            // Employees should ONLY come from stylist.team array (already loaded above)
            // If an employee is in bookings but not in team, they should NOT appear in calendar
            console.log('📋 Bookings contain employee IDs:', {
              bookingEmployeeIds: Array.from(bookingEmployeeIds),
              note: 'Employees are ONLY loaded from stylist.team array - NO employees will be added from bookings',
            });
            
            // Keep employees as-is (only from team array) - DO NOT modify employees list
            // Employees are already set from team array above, so we don't need to update them here
            console.log('✅ Employees list remains unchanged (only from stylist.team array)');
            
            // Set events - THIS IS THE KEY LINE THAT UPDATES THE UI
            console.log('🔄 About to update events state:', {
              bookingsCount: bookings.length,
              bookings: bookings.map(b => ({
                id: b.id,
                title: b.title,
                serviceType: b.serviceType,
                clientName: b.clientName,
                start: b.start.toISOString(),
              })),
            });
            // لم نعد نحدّث events هنا؛ useBookings يتولى جلب المواعيد من الاشتراك
            
            // Comprehensive debug: Show ALL appointments with their details
            console.log('📋 ALL APPOINTMENTS LOADED:');
            bookings.forEach((booking, idx) => {
              const startDate = new Date(booking.start);
              const localDateString = `${startDate.getFullYear()}-${String(startDate.getMonth() + 1).padStart(2, '0')}-${String(startDate.getDate()).padStart(2, '0')}`;
              console.log(`  Appointment ${idx + 1}:`, {
                id: booking.id,
                bookingDocumentId: (booking as any).bookingDocumentId,
                title: booking.title,
                clientName: (booking as any).clientName,
                employeeId: booking.employeeId,
                employeeName: (booking as any).employeeName || (booking as any).providerName,
                startUTC: startDate.toISOString(),
                startLocal: startDate.toLocaleString(),
                localDateString: localDateString,
                dateInSaudi: `${startDate.getFullYear()}-${String(startDate.getMonth() + 1).padStart(2, '0')}-${String(startDate.getDate()).padStart(2, '0')}`,
                time: `${startDate.getHours()}:${String(startDate.getMinutes()).padStart(2, '0')}`,
                bookingStatus: (booking as any).bookingStatus,
              });
            });
            
            console.log('📅 EVENT DATES SUMMARY:');
            const datesMap = bookings.reduce((acc, b) => {
              const startDate = new Date(b.start);
              const localDateString = `${startDate.getFullYear()}-${String(startDate.getMonth() + 1).padStart(2, '0')}-${String(startDate.getDate()).padStart(2, '0')}`;
              if (!acc[localDateString]) {
                acc[localDateString] = [];
              }
              acc[localDateString].push({
                id: b.id,
                clientName: (b as any).clientName,
                employeeId: b.employeeId,
                time: `${startDate.getHours()}:${String(startDate.getMinutes()).padStart(2, '0')}`,
              });
              return acc;
            }, {} as Record<string, any[]>);
            
            Object.keys(datesMap).sort().forEach(date => {
              console.log(`  ${date}: ${datesMap[date].length} appointment(s)`);
              datesMap[date].forEach(apt => {
                console.log(`    - ${apt.clientName} at ${apt.time} (Employee: ${apt.employeeId})`);
              });
            });
            
            console.log('═══════════════════════════════════════════════════════');
            
            // Log client names to verify they're being fetched
            console.log('👤 Checking client names in bookings:');
            bookings.forEach((booking, index) => {
              console.log(`  Booking ${index + 1}:`, {
                clientId: booking.clientId,
                clientName: booking.clientName || '(not set)',
                title: booking.title,
                serviceType: booking.serviceType,
              });
            });
            
            // Load provider services
            const services = loadedProfile.servicesWithDuration || [];
            setProviderServices(services);
            setProviderProfile(loadedProfile);
            
            // Update newEvent end time based on default service duration
            const defaultServiceDuration = services.find(s => s.id === 'makeup')?.durationMinutes || 60;
            setNewEvent(prev => ({
              ...prev,
              end: addMinutes(prev.start, defaultServiceDuration),
            }));
            
            // Load working hours templates for all employees (async, but don't block)
            // We'll get employees from state, but since state update is async, we'll use the IDs we know
            const allEmployeeIds = Array.from(bookingEmployeeIds);
            if (allEmployeeIds.length > 0) {
              Promise.all(
                allEmployeeIds.map(empId => availabilityApi.getWorkingTemplate(empId))
              ).then((employeeTemplates) => {
                const hoursMap = new Map<string, WorkingTemplate>();
                allEmployeeIds.forEach((empId, idx) => {
                  hoursMap.set(empId, employeeTemplates[idx]);
                });
                setWorkingHours(hoursMap);
              }).catch((error) => {
                console.warn('⚠️ Failed to load some working hours templates:', error);
              });
            }
          },
          (error) => {
            console.error('❌ Real-time subscription error:', error);
            Alert.alert('خطأ', `فشل في الاتصال بالبيانات: ${error.message}`);
          },
          providerId, // providerId filter (undefined in admin mode)
          isAdmin // Pass isAdmin flag so admin can see ALL bookings regardless of providerId
        );
        */
        
        // لم نعد نستخدم اشتراكاً مباشراً هنا، لذا نعيد دالة تنظيف فارغة
        return () => {};
      } catch (error) {
        console.error('❌ Failed to load data:', error);
        // Show error to user but don't crash
        Alert.alert('خطأ', `فشل تحميل البيانات: ${error instanceof Error ? error.message : 'خطأ غير معروف'}`);
        return () => {}; // Return no-op cleanup function
      }
    };
    
    let unsubscribeFn: (() => void) | null | undefined = null;
    
    loadData().then((unsubscribe) => {
      unsubscribeFn = unsubscribe;
    }).catch((error) => {
      console.error('❌ Error setting up real-time subscription:', error);
    });
    
    // Cleanup function to unsubscribe when component unmounts
    return () => {
      if (unsubscribeFn) {
        console.log('🔴 Cleaning up real-time subscription...');
        unsubscribeFn();
      }
    };
  }, []);

  // Reload provider profile when screen is focused (to get updated max booking period)
  useFocusEffect(
    useCallback(() => {
      loadProviderProfile();
    }, [])
  );

  // Function to reload working hours
  const refreshWorkingHours = async () => {
    try {
      console.log('🔄 Reloading working hours...');
      const templates = await Promise.all(
        employees.map(emp => availabilityApi.getWorkingTemplate(emp.id))
      );
      const hoursMap = new Map<string, WorkingTemplate>();
      employees.forEach((emp, idx) => {
        hoursMap.set(emp.id, templates[idx]);
      });
      // Force update by creating new Map instance
      setWorkingHours(new Map(hoursMap));
      console.log('✅ Working hours reloaded:', Array.from(hoursMap.entries()).map(([id, tpl]) => ({
        employeeId: id,
        hours: tpl.weekly
      })));
      
      // Clear availability cache to force reload of date-specific overrides
      setAvailabilityCache(new Map());
      setCacheLoading(new Set());
      
      // Force re-render by updating a dummy state
      setSelectedDate(new Date(selectedDate));
    } catch (error) {
      console.error('❌ Failed to reload working hours:', error);
    }
  };

  // View mode functionality
  const [viewMode, setViewMode] = useState<'calendar' | 'appointments'>('calendar');
  const [hoursMode, setHoursMode] = useState<'schedule' | 'hours'>('schedule');
  
  // Set up callback for when working hours are saved
  useEffect(() => {
    const callback = async () => {
      console.log('📞 onWorkingHoursSaved callback called');
      await refreshWorkingHours();
    };
    (global as any).onWorkingHoursSaved = callback;
    return () => {
      delete (global as any).onWorkingHoursSaved;
    };
  }, []);

  // Reload working hours when screen comes into focus (in case user saved and came back)
  useFocusEffect(
    useCallback(() => {
      if (hoursMode === 'schedule' && employees.length > 0) {
        refreshWorkingHours();
      }
    }, [hoursMode, employees])
  );
  const [modalVisible, setModalVisible] = useState(false);
  const [statusModalVisible, setStatusModalVisible] = useState(false);
  const [selectedEventForStatus, setSelectedEventForStatus] = useState<CalendarEvent | null>(null);
  
  // Helper function to get service duration from provider services
  const getServiceDuration = (serviceType: string, services: ServiceWithDuration[]): number => {
    const service = services.find(s => s.id === serviceType);
    return service?.durationMinutes || 60; // Default to 60 if service not found
  };
  
  const [newEvent, setNewEvent] = useState<{
    title: string;
    start: Date;
    end: Date;
    type: string;
    serviceName?: string;
    serviceType?: 'home' | 'location' | 'both' | null;
    notes: string;
    employeeId: string;
    numberOfPeople: number;
    clientId?: string;
    clientName?: string;
  }>({
    title: '',
    start: new Date(),
    end: addMinutes(new Date(), 60), // Will be updated when providerServices loads
    type: '', // user picks service first
    notes: '',
    employeeId: '',
    numberOfPeople: 1, // Default to 1 person
    serviceType: 'location',
    clientId: undefined,
    clientName: undefined,
  });

  const providerServiceType = providerProfile?.serviceType || 'location';
  const supportsBothServiceTypes = providerServiceType === 'both';

  /** Team members who offer the selected service and are not on offPeriod for the appointment day */
  const eligibleManualBookingEmployees = useMemo(() => {
    if (!providerProfile?.team || !newEvent.type) return [] as Employee[];
    const svc = providerServices.find((s) => s.id === newEvent.type);
    const day = new Date(newEvent.start);
    const notOffMembers = providerProfile.team.filter(
      (m) => !isMemberOffOnDate(toTeamMemberForBooking(m), day)
    );
    const strictServiceMatches =
      svc
        ? notOffMembers.filter((m) =>
            teamMemberOffersService(toTeamMemberForBooking(m), svc)
          )
        : [];
    // Be permissive for manual bookings: if service metadata/tags are missing or misaligned,
    // still allow non-off team members.
    const sourceMembers =
      strictServiceMatches.length > 0 ? strictServiceMatches : notOffMembers;
    const mapped = sourceMembers
      .map((m) => {
        const ex = employees.find((e) => e.id === m.id);
        return (
          ex ?? {
            id: m.id,
            name: m.name,
            color: '#9884b4',
            initials: String(m.name ?? '')
              .split(' ')
              .map((n) => n[0])
              .join('')
              .substring(0, 2) || 'م',
          }
        );
      });
    // Last-resort fallback: if filters are too strict/misaligned with data,
    // still allow booking with visible employees instead of blocking.
    if (mapped.length === 0 && employees.length > 0) {
      return employees;
    }
    return mapped;
  }, [providerProfile, newEvent.type, newEvent.start, providerServices, employees]);

  /** Time slot starts from scheduleTemplate + duration step, minus occupied bookings */
  const manualBookingSlotLabels = useMemo(() => {
    if (!newEvent.type || !newEvent.employeeId || !providerProfile?.team) return [] as string[];
    const member = providerProfile.team.find((t) => t.id === newEvent.employeeId);
    const svc = providerServices.find((s) => s.id === newEvent.type);
    if (!member) return [] as string[];
    const fallbackDuration = getDefaultServiceSpec().durationMinutes;
    const slotDur = (svc?.durationMinutes || fallbackDuration) * (newEvent.numberOfPeople || 1);
    const day = new Date(
      newEvent.start.getFullYear(),
      newEvent.start.getMonth(),
      newEvent.start.getDate()
    );
    const dates = buildManualBookingSlotDates({
      day,
      member: toTeamMemberForBooking(member),
      slotDurationMinutes: slotDur,
      bufferMinutes: providerProfile.bufferTimeMinutes ?? 0,
      events: events.map((e) => ({
        start: e.start,
        end: e.end,
        employeeId: e.employeeId,
        bookingStatus: e.bookingStatus,
      })),
      employeeId: newEvent.employeeId,
    });
    const computed = dates.map((d) => getTimeString(d));
    // If no schedule slots were produced (missing schedule template / strict rules),
    // allow choosing from generic time options to avoid blocking manual booking.
    if (computed.length === 0) {
      const fallback: string[] = [];
      for (let h = 8; h < 24; h++) {
        for (let m = 0; m < 60; m += 15) {
          const date = new Date();
          date.setHours(h, m, 0, 0);
          fallback.push(getTimeString(date));
        }
      }
      for (let h = 0; h < 8; h++) {
        for (let m = 0; m < 60; m += 15) {
          const date = new Date();
          date.setHours(h, m, 0, 0);
          fallback.push(getTimeString(date));
        }
      }
      return fallback;
    }
    return computed;
  }, [
    newEvent.type,
    newEvent.employeeId,
    newEvent.start,
    newEvent.numberOfPeople,
    providerProfile,
    providerServices,
    events,
  ]);

  const [selectedSlot, setSelectedSlot] = useState<Date | null>(null);
  const [mode, setMode] = useState<'day' | 'week' | 'month'>('day');
  const [showStartDropdown, setShowStartDropdown] = useState(false);
  const [showEndDropdown, setShowEndDropdown] = useState(false);
  const [dropdownPosition, setDropdownPosition] = useState({ x: 0, y: 0 });
  const [activeDropdown, setActiveDropdown] = useState<'start' | 'employee' | 'service' | null>(null);

  const selectedServiceLabel = useMemo(() => {
    if (newEvent.serviceName && newEvent.serviceName.trim()) return newEvent.serviceName;
    if (!newEvent.type) return 'اختر الخدمة';
    const svc = providerServices.find((s) => s.id === newEvent.type);
    return svc?.name || getTypeName(newEvent.type, undefined, providerServices) || 'اختر الخدمة';
  }, [newEvent.serviceName, newEvent.type, providerServices]);

  const selectedEmployeeLabel = useMemo(() => {
    if (!newEvent.employeeId) return 'اختر خبيرة';
    return (
      eligibleManualBookingEmployees.find((emp) => emp.id === newEvent.employeeId)?.name ||
      employees.find((emp) => emp.id === newEvent.employeeId)?.name ||
      'اختر خبيرة'
    );
  }, [newEvent.employeeId, eligibleManualBookingEmployees, employees]);

  const selectedStartTimeLabel = useMemo(() => {
    if (!newEvent.employeeId) return 'اختر الخبيرة أولاً';
    if ((manualBookingSlotLabels?.length ?? 0) === 0) return 'لا توجد أوقات متاحة';
    const currentLabel = getTimeString(newEvent.start);
    return manualBookingSlotLabels.includes(currentLabel)
      ? currentLabel
      : (manualBookingSlotLabels[0] || currentLabel);
  }, [newEvent.employeeId, newEvent.start, manualBookingSlotLabels]);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [displayDate, setDisplayDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showViewDropdown, setShowViewDropdown] = useState(false);
  const [viewDropdownLayout, setViewDropdownLayout] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const viewDropdownButtonRef = useRef<TouchableOpacity>(null);
  
  // Search functionality
  const [isSearchMode, setIsSearchMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<CalendarEvent[]>([]);
  
  // Callbacks لتحديث viewMode بشكل صحيح
  const handleSetCalendarMode = useCallback(() => {
    setViewMode((prev) => {
      if (prev === 'calendar') return prev;
      void Haptics.selectionAsync();
      return 'calendar';
    });
  }, []);

  const handleSetAppointmentsMode = useCallback(() => {
    setViewMode((prev) => {
      if (prev === 'appointments') return prev;
      void Haptics.selectionAsync();
      return 'appointments';
    });
  }, []);
  
  // Client selection state
  const params = useLocalSearchParams<{ clientId?: string }>();
  const [selectedClient, setSelectedClient] = useState<ClientProfile | null>(null);
  const [clientPickerOpen, setClientPickerOpen] = useState(false);
  const [shouldReopenAddModal, setShouldReopenAddModal] = useState(false);
  
  // New state for empty cell popup
  const [popVisible, setPopVisible] = useState(false);
  const [popAnchor, setPopAnchor] = useState<{x: number; y: number; width: number; height: number} | null>(null);
  const [selectedEmptyCell, setSelectedEmptyCell] = useState<{ date: Date; employeeId?: string } | null>(null);
  
  // Ref map to store cell refs
  const cellRefs = useMemo(() => new Map<string, React.RefObject<View>>(), []);
  
  // Helper to measure a cell and show popover
  const showPopoverForCell = (cellRef: React.RefObject<View>, date: Date, employeeId?: string) => {
    if (!cellRef.current) return;
    
    setSelectedEmptyCell({ date, employeeId });
    
    // measure absolute coordinates of the cell on screen
    (cellRef.current as any).measureInWindow((x: number, y: number, w: number, h: number) => {
      setPopAnchor({ x, y, width: w, height: h });
      setPopVisible(true);
    });
  };


  // 20 distinct colors - nice, not too dark colors
  const distinctColors = [
    '#FF6B6B', // Coral Red
    '#4ECDC4', // Turquoise
    '#45B7D1', // Sky Blue
    '#96CEB4', // Mint Green
    '#FFEAA7', // Soft Yellow
    '#DDA0DD', // Plum
    '#98D8C8', // Seafoam
    '#F7DC6F', // Golden Yellow
    '#BB8FCE', // Lavender
    '#85C1E9', // Light Blue
    '#F8C471', // Peach
    '#82E0AA', // Light Green
    '#F1948A', // Salmon
    '#85C1E9', // Baby Blue
    '#FAD7A0', // Apricot
    '#A9CCE3', // Powder Blue
    '#F9E79F', // Cream Yellow
    '#D7BDE2', // Light Purple
    '#A3E4D7', // Aqua
    '#F5B7B1', // Light Pink
  ];
  
  // Log when selectedDate changes
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [calendarType, setCalendarType] = useState<'gregorian' | 'hijri'>('gregorian');
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const startTimeRef = useRef<any>(null);
  const employeeRef = useRef<any>(null);
  const serviceRef = useRef<any>(null);

  // Initialize notifications (only once on mount)
  useEffect(() => {
    const initializeNotifications = async () => {
      try {
        const result = await NotificationService.getInstance().initialize();
        if (result) {
          console.log('Notifications initialized successfully');
          
          // Healing pass: Re-schedule notifications for existing appointments (only on first load)
          await NotificationService.getInstance().healNotifications(events);
        } else {
          console.log('Failed to initialize notifications');
        }
      } catch (error) {
        console.error('Failed to initialize notifications:', error);
      }
    };

    initializeNotifications();
  }, []); // Remove events dependency to prevent re-running on every event change

  // Load client from route param if provided
  useEffect(() => {
    const loadClient = async () => {
      if (params?.clientId) {
        try {
          const c = await clientsFirebaseApi.getClient(String(params.clientId));
          if (c) setSelectedClient(c);
        } catch {
          // ignore if not found
        }
      }
    };
    loadClient();
  }, [params?.clientId]);

  // Gregorian to Hijri conversion using moment-hijri
  const gregorianToHijri = (date: Date) => {
    // Use moment-hijri for reliable conversion
    const momentDate = moment(date);
    return {
      year: momentDate.iYear(),
      month: momentDate.iMonth() + 1, // iMonth() returns 0-based index
      day: momentDate.iDate()
    };
  };

  // Get Western/Gregorian month names in Arabic
  const getWesternMonthName = (date: Date) => {
    const monthNames = [
      'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
      'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
    ];
    return monthNames[date.getMonth()];
  };

  // Get Hijri month length using moment-hijri
  const getHijriMonthLength = (hijriYear: number, hijriMonth: number) => {
    return moment().iYear(hijriYear).iMonth(hijriMonth - 1).iDaysInMonth();
  };

  // Check if time is within working hours (supports both weekly template and date-specific overrides)
  const isWithinWorkingHours = useCallback(async (time: Date, employeeId: string): Promise<boolean> => {
    try {
      // Use getAvailabilityForDate which checks DayOverride first, then falls back to weekly template
      const ranges = await availabilityApi.getAvailabilityForDate(employeeId, time);
      
      if (ranges.length === 0) return false; // No working hours for this day
      
      const timeMins = toMinutes(time);
      return ranges.some(range => timeMins >= range.startMins && timeMins <= range.endMins);
    } catch (error) {
      console.error('Error checking working hours:', error);
      // Fallback to template-based check
      const template = workingHours.get(employeeId);
      if (!template) return true;
      
      const dayIndex = time.getDay(); // 0 = Sunday
      const dayKey = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][dayIndex] as keyof typeof template.weekly;
      const ranges = template.weekly[dayKey] || [];
      
      if (ranges.length === 0) return false;
      
      const timeMins = toMinutes(time);
      return ranges.some(range => timeMins >= range.startMins && timeMins <= range.endMins);
    }
  }, [workingHours]);
  
  // Synchronous version for use in render (uses memoized availability cache)
  const [availabilityCache, setAvailabilityCache] = useState<Map<string, Map<string, TimeRange[]>>>(new Map());
  const [cacheLoading, setCacheLoading] = useState<Set<string>>(new Set()); // Track which dates are being loaded
  
  // Pre-load availability for visible dates (with incremental updates)
  useEffect(() => {
    let cancelled = false;
    const loadAvailability = async () => {
      const datesToLoad = [];
      
      // Load availability for selected date and surrounding dates
      for (let i = -7; i <= 7; i++) {
        const date = new Date(selectedDate);
        date.setDate(date.getDate() + i);
        datesToLoad.push(date);
      }
      
      // Mark dates as loading
      const loadingKeys = new Set<string>();
      for (const employee of employees) {
        for (const date of datesToLoad) {
          const dateKey = toLocalISODate(date);
          const cacheKey = `${employee.id}-${dateKey}`;
          loadingKeys.add(cacheKey);
        }
      }
      setCacheLoading(loadingKeys);
      
      // Load availability incrementally (update cache as each employee/date loads)
      for (const employee of employees) {
        if (cancelled) break;
        
        const employeeCache = new Map<string, TimeRange[]>();
        
        // Load dates in parallel for better performance
        const datePromises = datesToLoad.map(async (date) => {
          try {
            const ranges = await availabilityApi.getAvailabilityForDate(employee.id, date);
            const dateKey = toLocalISODate(date);
            return { dateKey, ranges };
          } catch (error) {
            console.error(`Error loading availability for ${employee.id} on ${date}:`, error);
            const dateKey = toLocalISODate(date);
            return { dateKey, ranges: [] };
          }
        });
        
        const dateResults = await Promise.all(datePromises);
        
        if (cancelled) break;
        
        // Update cache incrementally
        setAvailabilityCache(prev => {
          const newCache = new Map(prev);
          const employeeCache = new Map(newCache.get(employee.id) || new Map());
          
          for (const { dateKey, ranges } of dateResults) {
            employeeCache.set(dateKey, ranges);
            const cacheKey = `${employee.id}-${dateKey}`;
            loadingKeys.delete(cacheKey);
          }
          
          newCache.set(employee.id, employeeCache);
          return newCache;
        });
      }
      
      // Clear loading state
      if (!cancelled) {
        setCacheLoading(new Set());
      }
    };
    
    loadAvailability();
    
    return () => {
      cancelled = true;
    };
  }, [selectedDate, employees]);
  
  // Synchronous version that uses cache with smart fallback
  const isWithinWorkingHoursSync = useCallback((time: Date, employeeId: string): boolean => {
    const dateKey = toLocalISODate(time);
    const cacheKey = `${employeeId}-${dateKey}`;
    const isLoading = cacheLoading.has(cacheKey);
    const timeMins = toMinutes(time);
    const timeString = `${time.getHours()}:${String(time.getMinutes()).padStart(2, '0')}`;
    
    // Try cache first
    const employeeCache = availabilityCache.get(employeeId);
    if (employeeCache) {
      const ranges = employeeCache.get(dateKey);
      
      // If we have cached data (even if empty array), use it
      if (ranges !== undefined) {
        if (ranges.length === 0) {
          console.log(`❌ isWithinWorkingHoursSync: No ranges for ${timeString} (${timeMins} mins) - employee: ${employeeId}, date: ${dateKey}`);
          return false;
        }
        
        const isWithin = ranges.some(range => {
          const result = timeMins >= range.startMins && timeMins <= range.endMins;
          if (!result) {
            console.log(`❌ isWithinWorkingHoursSync: ${timeString} (${timeMins} mins) not in range [${range.startMins}-${range.endMins}]`);
          }
          return result;
        });
        
        if (isWithin) {
          console.log(`✅ isWithinWorkingHoursSync: ${timeString} (${timeMins} mins) is within working hours`);
        }
        return isWithin;
      }
    }
    
    // If cache is loading, use template as fallback (optimistic rendering)
    // This prevents the "gray flash" during loading
    if (isLoading || !employeeCache) {
      const template = workingHours.get(employeeId);
      if (!template) {
        console.log(`⚠️ isWithinWorkingHoursSync: No template for ${employeeId} - defaulting to true`);
        return true; // Default to available if no template
      }
      
      const dayIndex = time.getDay();
      const dayKey = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][dayIndex] as keyof typeof template.weekly;
      const ranges = template.weekly[dayKey] || [];
      
      if (ranges.length === 0) {
        console.log(`❌ isWithinWorkingHoursSync: No ranges in template for ${dayKey} - ${timeString} (${timeMins} mins)`);
        return false;
      }
      
      const isWithin = ranges.some(range => {
        const result = timeMins >= range.startMins && timeMins <= range.endMins;
        if (!result) {
          console.log(`❌ isWithinWorkingHoursSync (template): ${timeString} (${timeMins} mins) not in range [${range.startMins}-${range.endMins}]`);
        }
        return result;
      });
      
      if (isWithin) {
        console.log(`✅ isWithinWorkingHoursSync (template): ${timeString} (${timeMins} mins) is within working hours`);
      }
      return isWithin;
    }
    
    // No cache and not loading - default to template
    const template = workingHours.get(employeeId);
    if (!template) {
      console.log(`⚠️ isWithinWorkingHoursSync: No template for ${employeeId} (no cache, not loading) - defaulting to true`);
      return true;
    }
    
    const dayIndex = time.getDay();
    const dayKey = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][dayIndex] as keyof typeof template.weekly;
    const ranges = template.weekly[dayKey] || [];
    
    if (ranges.length === 0) {
      console.log(`❌ isWithinWorkingHoursSync: No ranges in template for ${dayKey} (no cache, not loading) - ${timeString} (${timeMins} mins)`);
      return false;
    }
    
    const isWithin = ranges.some(range => {
      const result = timeMins >= range.startMins && timeMins <= range.endMins;
      if (!result) {
        console.log(`❌ isWithinWorkingHoursSync (final fallback): ${timeString} (${timeMins} mins) not in range [${range.startMins}-${range.endMins}]`);
      }
      return result;
    });
    
    if (isWithin) {
      console.log(`✅ isWithinWorkingHoursSync (final fallback): ${timeString} (${timeMins} mins) is within working hours`);
    }
    return isWithin;
  }, [availabilityCache, workingHours, cacheLoading]);

  // Helper function to get max booking date
  const getMaxBookingDate = (): Date | null => {
    if (!providerProfile) {
      console.log('⚠️ providerProfile is null - cannot check max booking date');
      return null;
    }
    
    console.log('📋 Provider profile max booking settings:', {
      type: providerProfile.maxBookingPeriodType,
      months: providerProfile.maxBookingMonths,
      customDate: providerProfile.maxBookingDate,
      fullProfile: JSON.stringify({
        maxBookingPeriodType: providerProfile.maxBookingPeriodType,
        maxBookingMonths: providerProfile.maxBookingMonths,
        maxBookingDate: providerProfile.maxBookingDate
      }, null, 2)
    });
    
    if (providerProfile.maxBookingPeriodType === 'months' && providerProfile.maxBookingMonths) {
      const today = new Date();
      const maxDate = addMonths(today, providerProfile.maxBookingMonths);
      // Set to end of day to allow booking on the last day
      maxDate.setHours(23, 59, 59, 999);
      
      console.log('📅 Max booking date (months):', {
        today: today.toISOString(),
        todayString: `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`,
        months: providerProfile.maxBookingMonths,
        maxDate: maxDate.toISOString(),
        maxDateString: `${maxDate.getFullYear()}-${String(maxDate.getMonth() + 1).padStart(2, '0')}-${String(maxDate.getDate()).padStart(2, '0')}`
      });
      return maxDate;
    } else if (providerProfile.maxBookingPeriodType === 'custom' && providerProfile.maxBookingDate) {
      const customDate = new Date(providerProfile.maxBookingDate);
      customDate.setHours(23, 59, 59, 999);
      console.log('📅 Max booking date (custom):', {
        customDate: customDate.toISOString(),
        customDateString: `${customDate.getFullYear()}-${String(customDate.getMonth() + 1).padStart(2, '0')}-${String(customDate.getDate()).padStart(2, '0')}`
      });
      return customDate;
    }
    
    console.log('⚠️ No max booking period set - returning null', {
      hasType: !!providerProfile.maxBookingPeriodType,
      hasMonths: !!providerProfile.maxBookingMonths,
      hasCustomDate: !!providerProfile.maxBookingDate
    });
    return null;
  };

  // Check if date is within max booking period and has working hours
  // STRICT: If max booking period is configured, enforce it strictly
  const isDateBookable = (date: Date, employeeId: string): { allowed: boolean; reason?: string } => {
    // First check if providerProfile is loaded
    if (!providerProfile) {
      console.log('⚠️ providerProfile is null - BLOCKING booking until profile is loaded');
      return { allowed: false, reason: 'جاري تحميل بيانات الحساب...' };
    }
    
    const maxBookingDate = getMaxBookingDate();
    const dateOnly = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    dateOnly.setHours(0, 0, 0, 0); // Reset to midnight for accurate comparison
    
    console.log('🔍 STRICT Checking if date is bookable:', {
      date: dateOnly.toISOString(),
      dateString: `${dateOnly.getFullYear()}-${String(dateOnly.getMonth() + 1).padStart(2, '0')}-${String(dateOnly.getDate()).padStart(2, '0')}`,
      maxBookingDate: maxBookingDate?.toISOString(),
      maxDateString: maxBookingDate ? `${maxBookingDate.getFullYear()}-${String(maxBookingDate.getMonth() + 1).padStart(2, '0')}-${String(maxBookingDate.getDate()).padStart(2, '0')}` : null,
      hasMaxDate: !!maxBookingDate,
      providerProfile: {
        type: providerProfile.maxBookingPeriodType,
        months: providerProfile.maxBookingMonths,
        customDate: providerProfile.maxBookingDate
      }
    });
    
    // STRICT: If max booking period is configured, it MUST be enforced
    // Only allow booking if maxBookingDate is null AND no period type is set
    if (providerProfile.maxBookingPeriodType && !maxBookingDate) {
      console.log('❌ STRICT: Max booking period type is set but maxBookingDate is null - BLOCKING');
      return { allowed: false, reason: 'خطأ في إعدادات فترة الحجز. يرجى التحقق من الإعدادات.' };
    }
    
    // If no max booking period is set (both type and date are null/undefined), allow all dates
    if (!maxBookingDate && !providerProfile.maxBookingPeriodType) {
      console.log('✅ No max booking period configured - allowing all dates (but checking working hours)');
      // Still check if working hours are defined
      const dateKey = toLocalISODate(date);
      const employeeCache = availabilityCache.get(employeeId);
      const ranges = employeeCache?.get(dateKey);
      
      if (!ranges || ranges.length === 0) {
        // Check template as fallback
        const template = workingHours.get(employeeId);
        if (template) {
          const dayIndex = date.getDay();
          const dayKey = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][dayIndex] as keyof typeof template.weekly;
          const templateRanges = template.weekly[dayKey] || [];
          if (templateRanges.length === 0) {
            return { allowed: false, reason: 'لم يتم تحديد ساعات العمل لهذا التاريخ' };
          }
        } else {
          return { allowed: false, reason: 'لم يتم تحديد ساعات العمل لهذا التاريخ' };
        }
      }
      
      return { allowed: true };
    }
    
    // Check if date is after max booking date
    if (!maxBookingDate) {
      // If no max booking date is set, allow the date
      return { allowed: true };
    }
    
    const maxDateOnly = new Date(maxBookingDate.getFullYear(), maxBookingDate.getMonth(), maxBookingDate.getDate());
    
    // Reset time to midnight for accurate comparison
    dateOnly.setHours(0, 0, 0, 0);
    maxDateOnly.setHours(0, 0, 0, 0);
    
    const dateTime = dateOnly.getTime();
    const maxDateTime = maxDateOnly.getTime();
    
    console.log('📊 Date comparison:', {
      dateOnly: dateOnly.toISOString(),
      dateString: `${dateOnly.getFullYear()}-${String(dateOnly.getMonth() + 1).padStart(2, '0')}-${String(dateOnly.getDate()).padStart(2, '0')}`,
      dateTime: dateTime,
      maxDateOnly: maxDateOnly.toISOString(),
      maxDateString: `${maxDateOnly.getFullYear()}-${String(maxDateOnly.getMonth() + 1).padStart(2, '0')}-${String(maxDateOnly.getDate()).padStart(2, '0')}`,
      maxDateTime: maxDateTime,
      isAfter: dateTime > maxDateTime,
      isEqual: dateTime === maxDateTime,
      difference: dateTime - maxDateTime,
      differenceDays: Math.floor((dateTime - maxDateTime) / (1000 * 60 * 60 * 24))
    });
    
    if (dateTime > maxDateTime) {
      console.log('❌ Date is after max booking date - BLOCKED');
      return { 
        allowed: false, 
        reason: `لا يمكن الحجز بعد ${format(maxBookingDate, 'EEEE، d MMMM yyyy', { locale: ar })}. يرجى تحديد ساعات العمل للتواريخ البعيدة أولاً.` 
      };
    }
    
    // Also check if date is in the past (should not allow past dates)
    const today = new Date();
    const todayOnly = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if (dateOnly < todayOnly) {
      console.log('❌ Date is in the past - BLOCKED');
      return {
        allowed: false,
        reason: 'لا يمكن الحجز في تواريخ سابقة'
      };
    }
    
    console.log('✅ Date is within allowed range');
    
    // Check if working hours are defined for this date
    const dateKey = toLocalISODate(date);
    const employeeCache = availabilityCache.get(employeeId);
    const ranges = employeeCache?.get(dateKey);
    
    if (!ranges || ranges.length === 0) {
      // Check template as fallback
      const template = workingHours.get(employeeId);
      if (template) {
        const dayIndex = date.getDay();
        const dayKey = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][dayIndex] as keyof typeof template.weekly;
        const templateRanges = template.weekly[dayKey] || [];
        if (templateRanges.length === 0) {
          console.log('❌ isDateBookable: No working hours in template for this day');
          return { allowed: false, reason: 'لم يتم تحديد ساعات العمل لهذا التاريخ' };
        }
        console.log('✅ isDateBookable: Found working hours in template');
      } else {
        console.log('❌ isDateBookable: No template found for employee');
        return { allowed: false, reason: 'لم يتم تحديد ساعات العمل لهذا التاريخ' };
      }
    } else {
      console.log('✅ isDateBookable: Found working hours in cache');
    }
    
    console.log('✅ isDateBookable: Date is bookable and has working hours');
    return { allowed: true };
  };

  // Check for overlapping events for a specific employee
  // Returns { available: boolean, reason?: string }
  const isTimeAvailable = (start: Date, end: Date, employeeId: string, clientId?: string, clientName?: string): { available: boolean; reason?: string } => {
    // First check if date is within max booking period and has working hours
    const dateCheck = isDateBookable(start, employeeId);
    if (!dateCheck.allowed) {
      console.log('❌ isTimeAvailable: Date is not bookable:', dateCheck.reason);
      // Check if reason is about max booking period
      if (dateCheck.reason?.includes('لا يمكن الحجز بعد') || dateCheck.reason?.includes('خارج فترة')) {
        return { available: false, reason: 'هذا الحجز خارج فترة الإتاحة للحجوزات' };
      }
      return { available: false, reason: dateCheck.reason || 'لا يمكن الحجز في هذا التاريخ' };
    }
    
    // Then check if time is within working hours (only if date is bookable)
    const startInHours = isWithinWorkingHoursSync(start, employeeId);
    const endInHours = isWithinWorkingHoursSync(end, employeeId);
    
    if (!startInHours || !endInHours) {
      const startMins = toMinutes(start);
      const endMins = toMinutes(end);
      const startString = `${start.getHours()}:${String(start.getMinutes()).padStart(2, '0')}`;
      const endString = `${end.getHours()}:${String(end.getMinutes()).padStart(2, '0')}`;
      
      // Get ranges for debugging
      const dateKey = toLocalISODate(start);
      const employeeCache = availabilityCache.get(employeeId);
      const ranges = employeeCache?.get(dateKey);
      const template = workingHours.get(employeeId);
      const dayIndex = start.getDay();
      const dayKey = template ? (['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][dayIndex] as keyof typeof template.weekly) : 'sun';
      const templateRanges = template?.weekly?.[dayKey] || [];
      
      console.log('❌ isTimeAvailable: Time is not within working hours:', {
        start: start.toISOString(),
        startString,
        startMins,
        end: end.toISOString(),
        endString,
        endMins,
        startInHours,
        endInHours,
        employeeId,
        dateKey,
        cachedRanges: ranges,
        templateRanges: templateRanges,
        hasTemplate: !!template
      });
      return { available: false, reason: 'هذا الوقت خارج ساعات العمل' };
    }
    
    // Then check for overlapping events (with buffer time)
    const bufferTimeMinutes = providerProfile?.bufferTimeMinutes || 0;
    
    console.log('🔍 isTimeAvailable: Checking buffer time:', {
      bufferTimeMinutes,
      hasProviderProfile: !!providerProfile,
      providerProfileBufferTime: providerProfile?.bufferTimeMinutes,
      start: start.toISOString(),
      end: end.toISOString(),
      employeeId,
      clientId,
      eventsCount: events.length,
    });
    
    const hasOverlap = events.some((event) => {
      if (event.employeeId !== employeeId) return false; // Only check same employee
      
      // Check if the new appointment is for the same client
      // We check both clientId (preferred) and clientName (fallback for old events)
      let isSameClient = false;
      
      if (clientId && event.clientId) {
        // Both have clientId - compare by ID (most reliable)
        isSameClient = clientId === event.clientId;
      } else if (clientName && event.clientName) {
        // Fallback: compare by name if clientId is not available
        // This handles old events that might not have clientId
        isSameClient = clientName === event.clientName;
      }
      
      console.log('🔍 Checking if same client:', {
        newClientId: clientId,
        newClientName: clientName,
        eventClientId: event.clientId,
        eventClientName: event.clientName,
        isSameClient,
        eventId: event.id,
        eventTitle: event.title,
      });
      
      // Add buffer time to event end time to create a "blocked period"
      // BUT: If it's the same client, don't add buffer time (allow immediate consecutive appointments)
      const eventEndWithBuffer = isSameClient 
        ? event.end  // No buffer for same client
        : addMinutes(event.end, bufferTimeMinutes);  // Apply buffer for different clients
      
      // Also add buffer time BEFORE event start if clients are different
      // This prevents adding appointments too close before an existing appointment
      const eventStartWithBuffer = isSameClient
        ? event.start  // No buffer for same client
        : new Date(event.start.getTime() - bufferTimeMinutes * 60 * 1000);  // Subtract buffer time before event start
      
      // Check if new appointment overlaps with the blocked period (event + buffer)
      // The blocked period is from (event.start - bufferTimeMinutes) to (event.end + bufferTimeMinutes)
      // BUT: If same client, the blocked period is just from event.start to event.end (no buffer)
      // New appointment overlaps if:
      // - new start < eventEndWithBuffer AND new end > eventStartWithBuffer
      // In other words, they DON'T overlap if:
      // - new start >= eventEndWithBuffer (new starts at or after buffer period ends) OR
      // - new end <= eventStartWithBuffer (new ends at or before buffer period starts)
      
      // Use getTime() for accurate comparison
      const startTime = start.getTime();
      const endTime = end.getTime();
      const eventStartWithBufferTime = eventStartWithBuffer.getTime();
      const eventEndWithBufferTime = eventEndWithBuffer.getTime();
      
      // Check if new appointment starts after buffer period ends
      const newStartsAfterBuffer = startTime >= eventEndWithBufferTime;
      // Check if new appointment ends before buffer period starts (with buffer before event)
      const newEndsBeforeBuffer = endTime <= eventStartWithBufferTime;
      
      if (newStartsAfterBuffer || newEndsBeforeBuffer) {
        console.log('✅ No overlap - enough gap exists:', {
          newStartsAfterBuffer,
          newEndsBeforeBuffer,
          startTime,
          endTime,
          eventStartWithBufferTime,
          eventStartTime: event.start.getTime(),
          eventEndWithBufferTime,
          eventEndTime: event.end.getTime(),
          bufferTimeMinutes,
          isSameClient,
          eventClientId: event.clientId,
          newClientId: clientId,
        });
        return false; // No overlap - enough gap exists
      }
      
      // Overlap found (new appointment conflicts with event or its buffer period)
      console.log('⚠️ Overlap detected:', {
        eventStart: event.start.toISOString(),
        eventEnd: event.end.toISOString(),
        eventEndWithBuffer: eventEndWithBuffer.toISOString(),
        newStart: start.toISOString(),
        newEnd: end.toISOString(),
        bufferTimeMinutes,
        isSameClient,
        eventClientId: event.clientId,
        newClientId: clientId,
      });
      return true; // Overlap found (including buffer time)
    });
    
    if (hasOverlap) {
      console.log('❌ isTimeAvailable: Time overlaps with existing event (including buffer time):', {
        bufferTimeMinutes,
        start: start.toISOString(),
        end: end.toISOString(),
        clientId,
      });
      return { 
        available: false, 
        reason: bufferTimeMinutes > 0 
          ? `يجب ترك ${bufferTimeMinutes} دقيقة بين الحجوزات للتنقل بين المواقع` 
          : 'هذا الوقت محجوز بالفعل للخبيرة المختارة' 
      };
    }
    
    console.log('✅ isTimeAvailable: Time is available');
    return { available: true };
  };

  // Helper to measure a cell and show popover
  // Helper function to round time to nearest 15 minutes
  const roundToNearestQuarter = (date: Date): Date => {
    const rounded = new Date(date);
    const minutes = rounded.getMinutes();
    const roundedMinutes = Math.round(minutes / 15) * 15;
    rounded.setMinutes(roundedMinutes);
    rounded.setSeconds(0);
    rounded.setMilliseconds(0);
    return rounded;
  };

  // Handle tap on empty slot - now just a placeholder
  const handlePressCell = (date: Date, employeeId?: string, event?: any) => {
    // Check if date is within max booking period and has working hours
    if (employeeId) {
      const dateCheck = isDateBookable(date, employeeId);
      if (!dateCheck.allowed) {
        // Check if reason is about max booking period
        const reason = dateCheck.reason?.includes('لا يمكن الحجز بعد') 
          ? 'هذا الحجز خارج فترة الإتاحة للحجوزات'
          : (dateCheck.reason || 'لا يمكن الحجز في هذا التاريخ');
        Alert.alert('غير متاح', reason);
        return;
      }
    }
    
    // Go directly to add appointment
    let appointmentTime = new Date(date);
    
    // Round to nearest quarter hour (0, 15, 30, 45)
    appointmentTime = roundToNearestQuarter(appointmentTime);
    
    const now = new Date();
    const twoHoursFromNow = roundToNearestQuarter(new Date(now.getTime() + 2 * 60 * 60 * 1000));
    if (appointmentTime <= twoHoursFromNow) {
      appointmentTime = new Date(twoHoursFromNow);
    }
    
    const { durationMinutes: defaultServiceDuration } = getDefaultServiceSpec();
    const numberOfPeople = 1;
    const totalDurationMinutes = defaultServiceDuration * numberOfPeople;
    
    setNewEvent({
      title: selectedClient ? selectedClient.name : '',
      start: appointmentTime,
      end: addMinutes(appointmentTime, totalDurationMinutes),
      type: '',
      serviceName: undefined,
      serviceType: supportsBothServiceTypes ? (newEvent.serviceType || 'location') : providerServiceType,
      notes: '',
      employeeId: employeeId || '',
      numberOfPeople: numberOfPeople,
    });
    
    setShouldReopenAddModal(false);
    setModalVisible(true);
  };

  // Handle "Add Appointment" from popup
  const handleAddAppointmentFromPopup = () => {
    if (!selectedEmptyCell) return;
    
    // Check if date is within max booking period and has working hours
    if (selectedEmptyCell.employeeId) {
      const dateCheck = isDateBookable(selectedEmptyCell.date, selectedEmptyCell.employeeId);
      if (!dateCheck.allowed) {
        // Check if reason is about max booking period
        const reason = dateCheck.reason?.includes('لا يمكن الحجز بعد') 
          ? 'هذا الحجز خارج فترة الإتاحة للحجوزات'
          : (dateCheck.reason || 'لا يمكن الحجز في هذا التاريخ');
        Alert.alert('غير متاح', reason);
        setPopVisible(false);
        return;
      }
    }
    
    setSelectedSlot(selectedEmptyCell.date);
    
    // Use the tapped date/time, but ensure it's at least 2 hours in the future
    const now = new Date();
    const appointmentTime = new Date(selectedEmptyCell.date);
    
    // If the appointment time is less than 2 hours from now, set it to 2 hours from now
    const twoHoursFromNow = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    if (appointmentTime <= twoHoursFromNow) {
      appointmentTime.setTime(twoHoursFromNow.getTime());
    }
    
    const { durationMinutes: defaultServiceDuration } = getDefaultServiceSpec();
    
    setNewEvent({
      title: selectedClient ? selectedClient.name : '',
      start: appointmentTime,
      end: addMinutes(appointmentTime, defaultServiceDuration),
      type: '',
      serviceName: undefined,
      serviceType: supportsBothServiceTypes ? (newEvent.serviceType || 'location') : providerServiceType,
      notes: '',
      employeeId: selectedEmptyCell.employeeId || '',
      numberOfPeople: 1,
      clientId: selectedClient?.id,
      clientName: selectedClient?.name,
    });
    
    setPopVisible(false);
    setShouldReopenAddModal(false);
    setModalVisible(true);
  };

  // Handle "Highlight" from popup (placeholder for now)
  const handleHighlightFromPopup = () => {
    // TODO: Implement highlighting functionality
    Alert.alert('تظليل', 'سيتم إضافة ميزة التظليل قريباً');
    setPopVisible(false);
  };

  // Close popup
  const handleCloseEmptyCellPopup = () => {
    setPopVisible(false);
    setSelectedEmptyCell(null);
  };

  // Handle event creation
  const handleAddEvent = async () => {
    if (!newEvent.type) {
      Alert.alert('خطأ', 'يرجى اختيار الخدمة أولاً.');
      return;
    }
    // Validate inputs - title is no longer required, service type is used instead
    if (!newEvent.employeeId) {
      Alert.alert('خطأ', 'يرجى اختيار خبيرة.');
      setModalVisible(false);
      return;
    }
    
    // Check if client is blocked
    const clientIdToCheck = newEvent.clientId || selectedClient?.id;
    if (clientIdToCheck) {
      try {
        const client = await clientsFirebaseApi.getClient(clientIdToCheck);
        if (client?.isBlocked) {
          Alert.alert(
            'عميلة محظورة',
            `${client.name} محظورة ولا يمكنها حجز مواعيد.\n\nيرجى إلغاء الحظر من صفحة العملاء أولاً.`
          );
          setModalVisible(false);
          return;
        }
      } catch (error) {
        console.error('Error checking client block status:', error);
        // Continue if we can't check - don't block the booking
      }
    }
    
    // First check if date is within max booking period (explicit check before time availability)
    const dateCheck = isDateBookable(newEvent.start, newEvent.employeeId);
    if (!dateCheck.allowed) {
      const reason = dateCheck.reason?.includes('لا يمكن الحجز بعد') 
        ? 'هذا الحجز خارج فترة الإتاحة للحجوزات'
        : (dateCheck.reason || 'لا يمكن الحجز في هذا التاريخ');
      Alert.alert('غير متاح', reason);
      setModalVisible(false);
      return;
    }
    
    // Then check if time is available (within working hours and not overlapping)
    // Use newEvent.clientId if available, otherwise fall back to selectedClient?.id
    // clientIdToCheck already defined above for block check
    const clientNameToCheck = newEvent.clientName || selectedClient?.name;
    const timeCheck = isTimeAvailable(newEvent.start, newEvent.end, newEvent.employeeId, clientIdToCheck, clientNameToCheck);
    if (!timeCheck.available) {
      Alert.alert('غير متاح', timeCheck.reason || 'لا يمكن الحجز في هذا الوقت');
      setModalVisible(false);
      return;
    }
    
    // Get service name from providerServices if available
    const selectedService = providerServices.find(s => s.id === newEvent.type);
    const serviceName = selectedService?.name || getTypeName(newEvent.type);
    
    const finalServiceType =
      providerServiceType === 'both'
        ? (newEvent.serviceType === 'home' ? 'home' : 'location')
        : providerServiceType;

    const newEventWithId: CalendarEvent = {
      id: Date.now().toString(),
      title: serviceName, // Service name only
      start: newEvent.start,
      end: newEvent.end,
      color: 'rgba(152, 132, 180, 0.3)',
      notes: newEvent.notes,
      type: newEvent.type,
      serviceName: serviceName, // Store service name for display
      employeeId: newEvent.employeeId,
      clientId: newEvent.clientId || selectedClient?.id,
      clientName: newEvent.clientName || selectedClient?.name,
      numberOfPeople: newEvent.numberOfPeople || 1,
      serviceType: finalServiceType,
    };

    // Schedule notification for the appointment
    try {
      console.log('🔔 Scheduling notification for new appointment...');
      const notificationId = await NotificationService.getInstance().scheduleOneHourBefore(newEventWithId, 'bell');
      if (notificationId) {
        newEventWithId.notificationId = notificationId;
        console.log(`✅ Notification scheduled successfully for appointment: ${notificationId}`);
      } else {
        console.log('⚠️ Failed to schedule notification');
      }
    } catch (error) {
      console.error('❌ Failed to schedule notification:', error);
    }

    if (!providerProfile) {
      Alert.alert('خطأ', 'لم يتم تحميل بيانات الصالون.');
      return;
    }

    // Same id used by useBookings → subscribeToBookings (user.stylistId || user.id)
    const stylistAccountId = String(user?.stylistId || user?.id || '').trim();
    if (!stylistAccountId) {
      Alert.alert('خطأ', 'لا يمكن تحديد حساب الصالون.');
      return;
    }
    const teamMemberId = String(newEvent.employeeId || '').trim();

    try {
      console.log('💾 Saving booking to Firestore:', {
        stylistAccountId,
        teamMemberId,
        serviceName,
        date: newEvent.start.toISOString().split('T')[0],
        time: newEvent.start.toLocaleTimeString(),
      });

      await createBookingInFirestore(
        newEventWithId,
        stylistAccountId,
        teamMemberId,
        providerProfile.name
      );

      console.log('✅ Booking saved to Firestore successfully');
    } catch (error) {
      console.error('❌ Failed to save booking to Firestore:', error);
      Alert.alert('خطأ', `فشل حفظ الحجز: ${error instanceof Error ? error.message : 'خطأ غير معروف'}`);
      return;
    }

    console.log('Event added successfully:', {
      eventId: newEventWithId.id,
      title: newEventWithId.title,
      start: newEventWithId.start.toLocaleString(),
      end: newEventWithId.end.toLocaleString(),
      employeeId: newEventWithId.employeeId,
      totalEvents: events.length + 1,
    });

    setModalVisible(false);
    Alert.alert('نجح', 'تم إضافة الموعد!');
  };

  // Helper function to format time range
  const formatTimeRange = (start: Date, end: Date) => {
    const startTime = getTimeString(start);
    const endTime = getTimeString(end);
    return `${startTime} - ${endTime}`;
  };

  // Helper function to format date
  const formatEventDate = (date: Date) => {
    if (calendarType === 'gregorian') {
      return `${date.toLocaleDateString('ar-SA', { weekday: 'long' })} ${date.getDate()} ${getWesternMonthName(date)}`;
    } else {
      const hijriDate = gregorianToHijri(date);
      const dayName = date.toLocaleDateString('ar-SA', { weekday: 'long' });
      return `${dayName} ${hijriDate.day} ${getHijriMonthName(date)}`;
    }
  };

  // Handle event press (optional: show details or delete)
  const handlePressEvent = (event: CalendarEvent) => {
    const employee = employees.find(emp => emp.id === event.employeeId);
    const eventDate = formatEventDate(event.start);
    const timeRange = formatTimeRange(event.start, event.end);
    
    // Get fresh user data to ensure we have the latest state (important when switching accounts)
    const freshUser = authApi.getCurrentUser();
    const freshIsAdmin = freshUser.role === 'admin';
    const freshIsExpert = freshUser.role === 'expert';
    const freshEmployeeId = freshUser.employeeId || null;
    
    // Check if expert can delete this event (only their own events)
    // Convert both to strings for comparison to avoid type issues
    const eventEmpId = String(event.employeeId || '');
    const currentEmpId = String(freshEmployeeId || '');
    const canDelete = freshIsAdmin || (freshIsExpert && eventEmpId === currentEmpId && currentEmpId !== '');
    
    // Debug log
    if (!canDelete && freshIsExpert) {
      console.log('🚫 Delete blocked:', {
        freshIsAdmin,
        freshIsExpert,
        eventEmployeeId: eventEmpId,
        currentEmployeeId: currentEmpId,
        userRole: freshUser.role,
        userEmployeeId: freshUser.employeeId,
        userName: freshUser.name,
      });
    }
    
    // Build message with service type and client info
    let message = `${eventDate}\nالخبيرة: ${employee?.name || 'غير معروفة'}\nالوقت: ${timeRange}`;
    
    // Add service type
    if (event.serviceType === 'home') {
      message += '\nنوع الخدمة: في المنزل';
    } else if (event.serviceType === 'location') {
      message += '\nنوع الخدمة: في الموقع';
    }
    
    // Add client info if available
    if (event.clientName) {
      message += `\nالعميلة: ${event.clientName}`;
    }
    if (event.clientPhone) {
      message += `\nالجوال: ${event.clientPhone}`;
    }
    
    // Add address for home service
    if (event.serviceType === 'home') {
      if (event.clientDistrict) {
        message += `\nالمنطقة: ${event.clientDistrict}`;
      }
      if (event.clientCoordinates) {
        message += `\nالإحداثيات: ${event.clientCoordinates.latitude.toFixed(5)}, ${event.clientCoordinates.longitude.toFixed(5)}`;
      }
    }
    
    if (event.numberOfPeople && event.numberOfPeople > 1) {
      message += `\nعدد الأشخاص: ${event.numberOfPeople}`;
    }
    
    if (event.notes) {
      message += `\nملاحظات: ${event.notes}`;
    }
    
    const alertButtons = [];
    
    // Add status update button (opens modal instead of direct action)
    if (canDelete) {
      alertButtons.push({
        text: 'تغيير الحالة',
        onPress: () => {
          setSelectedEventForStatus(event);
          setStatusModalVisible(true);
        },
      });
    }
    
    // Add Google Maps button for home service
    if (event.serviceType === 'home' && (event.clientCoordinates || event.clientDistrict)) {
      alertButtons.push({
        text: 'فتح في خرائط Google',
        onPress: async () => {
          try {
            let url: string;
            if (event.clientCoordinates) {
              const { latitude, longitude } = event.clientCoordinates;
              // Use coordinates directly for more accurate location
              url = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
            } else {
              const encodedAddress = encodeURIComponent(event.clientDistrict || '');
              url = `https://www.google.com/maps/search/?api=1&query=${encodedAddress}`;
            }
            const canOpen = await Linking.canOpenURL(url);
            if (canOpen) {
              await Linking.openURL(url);
            } else {
              Alert.alert('خطأ', 'لا يمكن فتح خرائط Google');
            }
          } catch (error) {
            console.error('Error opening Google Maps:', error);
            Alert.alert('خطأ', 'حدث خطأ أثناء فتح خرائط Google');
          }
        },
      });
    }
    
    // Add call button if phone number is available
    if (event.clientPhone) {
      alertButtons.push({
        text: 'اتصال',
        onPress: async () => {
          try {
            const phoneUrl = `tel:${event.clientPhone}`;
            const canOpen = await Linking.canOpenURL(phoneUrl);
            if (canOpen) {
              await Linking.openURL(phoneUrl);
            } else {
              Alert.alert('خطأ', 'لا يمكن فتح تطبيق الهاتف');
            }
          } catch (error) {
            console.error('Error opening phone:', error);
            Alert.alert('خطأ', 'حدث خطأ أثناء فتح تطبيق الهاتف');
          }
        },
      });
    }
    
    if (canDelete) {
      alertButtons.push({
        text: 'حذف',
        style: 'destructive' as const,
        onPress: async () => {
            // Cancel the notification if it exists
            if (event.notificationId) {
              try {
                console.log('🔔 Cancelling notification for deleted appointment...');
                await NotificationService.getInstance().cancelReminder(event.id);
                console.log(`✅ Cancelled notification: ${event.notificationId}`);
              } catch (error) {
                console.error('❌ Failed to cancel notification:', error);
              }
            }
            // Delete from API (ignore error if event not found in API)
            try {
              await calendarApi.deleteEvent(event.id);
            } catch (error: any) {
              // If event not found in API, it might be from initialEvents - just log and continue
              if (error?.message?.includes('not found')) {
                console.log('⚠️ Event not found in API, removing from local state only');
              } else {
                throw error; // Re-throw if it's a different error
              }
            }
            // الحالة المحلية سيتم تحديثها من خلال اشتراك useBookings بعد حذف الحجز من Firestore
          },
      });
    }
    alertButtons.push({ text: 'إغلاق', style: 'cancel' as const });
    
    Alert.alert(
      event.title,
      message,
      alertButtons
    );
  };


  // Search functions
  const handleSearchPress = () => {
    setIsSearchMode(true);
    setSearchQuery('');
    setSearchResults([]);
  };

  const handleSearchCancel = () => {
    setIsSearchMode(false);
    setSearchQuery('');
    setSearchResults([]);
  };

  const handleSearchQueryChange = (query: string) => {
    setSearchQuery(query);
    
    if (query.trim() === '') {
      setSearchResults([]);
      return;
    }

    // Search through events
    const results = events.filter(event => {
      const searchTerm = query.toLowerCase();
      
      // Search in event title
      if (event.title.toLowerCase().includes(searchTerm)) return true;
      
      // Search in event notes
      if (event.notes && event.notes.toLowerCase().includes(searchTerm)) return true;
      
      // Search in employee name
      const employee = employees.find(emp => emp.id === event.employeeId);
      if (employee && employee.name.toLowerCase().includes(searchTerm)) return true;
      
      // Search in event type/service name
      const eventServiceName = event.serviceName || getTypeName(event.type, undefined, providerServices);
      if (eventServiceName && eventServiceName.toLowerCase().includes(searchTerm)) return true;
      
      return false;
    });
    
    setSearchResults(results);
  };

  const handleSearchResultPress = (event: CalendarEvent) => {
    // Navigate to the event's date
    setSelectedDate(new Date(event.start));
    setDisplayDate(new Date(event.start));
    setIsSearchMode(false);
    setSearchQuery('');
    setSearchResults([]);
    
    // Show event details
    handlePressEvent(event);
  };

  // Test notification function
  const handleTestNotification = async () => {
    try {
      // Send an immediate test notification with sound
      const notificationId = await NotificationService.getInstance().sendImmediateNotification(
        'اختبار الإشعار 🔊',
        'هذا إشعار تجريبي مع صوت للتأكد من عمل النظام',
        { type: 'test_notification' },
        'chime' // Use a distinctive sound for test notifications
      );
      
      if (notificationId) {
        Alert.alert('نجح', 'تم إرسال الإشعار التجريبي مع صوت بنجاح!');
      } else {
        Alert.alert('خطأ', 'فشل في إرسال الإشعار التجريبي.');
      }
    } catch (error) {
      console.error('Test notification error:', error);
      Alert.alert('خطأ', 'حدث خطأ أثناء إرسال إشعار الاختبار');
    }
  };

  // Debug function to list scheduled notifications
  const handleListNotifications = async () => {
    try {
      const notifications = await NotificationService.getInstance().getScheduledNotifications();
      if (notifications.length === 0) {
        Alert.alert('الإشعارات المجدولة', 'لا توجد إشعارات مجدولة حالياً');
      } else {
        const notificationList = notifications.map((notif, index) => 
          `${index + 1}. ${notif.content.title}\n   ${notif.content.body}`
        ).join('\n\n');
        Alert.alert('الإشعارات المجدولة', `${notifications.length} إشعارات:\n\n${notificationList}`);
      }
    } catch (error) {
      console.error('Error listing notifications:', error);
      Alert.alert('خطأ', 'فشل في الحصول على قائمة الإشعارات');
    }
  };

  // Debug function to clear all notifications and reschedule
  const handleClearAndRescheduleNotifications = async () => {
    try {
      await NotificationService.getInstance().clearAllAndReschedule(events);
      Alert.alert('نجح', 'تم مسح جميع الإشعارات وإعادة جدولتها');
    } catch (error) {
      console.error('Error clearing and rescheduling notifications:', error);
      Alert.alert('خطأ', 'فشل في مسح وإعادة جدولة الإشعارات');
    }
  };



  // Helper to generate 1-hour interval time options
  const getTimeOptions = () => {
    const options = [];
    // 8 AM to 11 PM - 15 minute intervals
    for (let h = 8; h < 24; h++) {
      for (let m = 0; m < 60; m += 15) {
        const date = new Date();
        date.setHours(h, m, 0, 0);
        options.push(getTimeString(date));
      }
    }
    // 12 AM to 7 AM - 15 minute intervals
    for (let h = 0; h < 8; h++) {
      for (let m = 0; m < 60; m += 15) {
        const date = new Date();
        date.setHours(h, m, 0, 0);
        options.push(getTimeString(date));
      }
    }
    return options;
  };
  const timeOptions = getTimeOptions();

  // Independent calendar systems - NO CONVERSION NEEDED
  const [hijriCurrentMonth, setHijriCurrentMonth] = useState(() => {
    const today = new Date();
    const todayHijri = gregorianToHijri(today);
    return { year: todayHijri.year, month: todayHijri.month };
  });

  // Generate Hijri calendar days independently
  const generateHijriMonthDays = (hijriYear: number, hijriMonth: number) => {
    const monthLength = getHijriMonthLength(hijriYear, hijriMonth);
    const days = [];
    
    for (let day = 1; day <= monthLength; day++) {
      days.push({ year: hijriYear, month: hijriMonth, day: day });
    }
    
    return days;
  };

  // Generate Gregorian calendar days independently
  const generateGregorianMonthDays = (gregorianYear: number, gregorianMonth: number) => {
    const firstDay = new Date(gregorianYear, gregorianMonth - 1, 1);
    const lastDay = new Date(gregorianYear, gregorianMonth, 0);
    const days = [];
    
    for (let day = 1; day <= lastDay.getDate(); day++) {
      days.push(new Date(gregorianYear, gregorianMonth - 1, day));
    }
    
    return days;
  };

  // Month navigation functions - SIMPLE AND INDEPENDENT
  const goToPreviousMonth = () => {
    if (calendarType === 'gregorian') {
      const newMonth = new Date(currentMonth);
      newMonth.setMonth(newMonth.getMonth() - 1);
      setCurrentMonth(newMonth);
    } else {
      // Hijri calendar navigation
      setHijriCurrentMonth(prev => {
        if (prev.month === 1) {
          return { year: prev.year - 1, month: 12 };
        } else {
          return { year: prev.year, month: prev.month - 1 };
        }
      });
    }
  };

  const goToNextMonth = () => {
    if (calendarType === 'gregorian') {
      const newMonth = new Date(currentMonth);
      newMonth.setMonth(newMonth.getMonth() + 1);
      setCurrentMonth(newMonth);
    } else {
      // Hijri calendar navigation
      setHijriCurrentMonth(prev => {
        if (prev.month === 12) {
          return { year: prev.year + 1, month: 1 };
        } else {
          return { year: prev.year, month: prev.month + 1 };
        }
      });
    }
  };

  const goToPreviousYear = () => {
    if (calendarType === 'gregorian') {
      const newMonth = new Date(currentMonth);
      newMonth.setFullYear(newMonth.getFullYear() - 1);
      setCurrentMonth(newMonth);
    } else {
      // Hijri calendar navigation
      setHijriCurrentMonth(prev => ({
        year: prev.year - 1,
        month: prev.month
      }));
    }
  };

  const goToNextYear = () => {
    if (calendarType === 'gregorian') {
      const newMonth = new Date(currentMonth);
      newMonth.setFullYear(newMonth.getFullYear() + 1);
      setCurrentMonth(newMonth);
    } else {
      // Hijri calendar navigation
      setHijriCurrentMonth(prev => ({
        year: prev.year + 1,
        month: prev.month
      }));
    }
  };

  const goToToday = () => {
    const today = new Date();
    setSelectedDate(today);
    setDisplayDate(today);
    
    // Close any open dropdowns
    setShowDatePicker(false);
    setShowViewDropdown(false);
    
    if (calendarType === 'gregorian') {
      setCurrentMonth(today);
    } else {
      // Set to current Hijri month
      const todayHijri = gregorianToHijri(today);
      setHijriCurrentMonth({ year: todayHijri.year, month: todayHijri.month });
    }
  };

  // Day navigation functions
  const goToPreviousDay = () => {
    console.log('goToPreviousDay called');
    const newDate = new Date(selectedDate);
    newDate.setDate(newDate.getDate() - 1);
    console.log('Setting selectedDate to:', newDate.toDateString());
    setSelectedDate(newDate);
    setDisplayDate(newDate);
  };

  const goToNextDay = () => {
    console.log('goToNextDay called');
    const newDate = new Date(selectedDate);
    newDate.setDate(newDate.getDate() + 1);
    console.log('Setting selectedDate to:', newDate.toDateString());
    setSelectedDate(newDate);
    setDisplayDate(newDate);
  };

  // Week navigation functions
  const goToPreviousWeek = () => {
    console.log('goToPreviousWeek called');
    const newDate = new Date(selectedDate);
    newDate.setDate(newDate.getDate() - 7);
    console.log('Setting selectedDate to:', newDate.toDateString());
    setSelectedDate(newDate);
    setDisplayDate(newDate);
  };

  const goToNextWeek = () => {
    console.log('goToNextWeek called');
    const newDate = new Date(selectedDate);
    newDate.setDate(newDate.getDate() + 7);
    console.log('Setting selectedDate to:', newDate.toDateString());
    setSelectedDate(newDate);
    setDisplayDate(newDate);
  };

  const toggleCalendarType = () => {
    setCalendarType(prev => {
      if (prev === 'gregorian') {
        // Switching to Hijri - set to today's date but display as Hijri
        const today = new Date();
        setSelectedDate(today);
        setDisplayDate(today);
        setCurrentMonth(today);
        const todayHijri = gregorianToHijri(today);
        setHijriCurrentMonth({ year: todayHijri.year, month: todayHijri.month });
        return 'hijri';
      } else {
        // Switching to Gregorian - set to today's Gregorian date
        const today = new Date();
        setSelectedDate(today);
        setDisplayDate(today);
        setCurrentMonth(today);
        const todayHijri = gregorianToHijri(today);
        setHijriCurrentMonth({ year: todayHijri.year, month: todayHijri.month });
        return 'gregorian';
      }
    });
  };

  const getGregorianMonthName = (date: Date) => {
    return gregorianMonthNames[date.getMonth()];
  };

  // Gregorian month names in Arabic
  const gregorianMonthNames = [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
    'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
  ];

  // Hijri month names
  const hijriMonthNames = [
    'محرم', 'صفر', 'ربيع الأول', 'ربيع الثاني', 'جمادى الأولى', 'جمادى الآخرة',
    'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'
  ];

  const getHijriMonthName = (date: Date) => {
    const hijriDate = gregorianToHijri(date);
    return hijriMonthNames[hijriDate.month - 1];
  };

  // Helper to set time on a Date
  const setTimeOnDate = (date: Date, time: string) => {
    // Parse time string like "2 م", "8 ص", "9:15 ص", "2:30 م"
    const timeMatch = time.match(/(\d+)(?::(\d+))?\s*(م|ص)/);
    if (!timeMatch) return date;
    
    let hour = parseInt(timeMatch[1]);
    const minutes = timeMatch[2] ? parseInt(timeMatch[2]) : 0;
    const period = timeMatch[3];
    
    // Convert to 24-hour format
    if (period === 'م' && hour !== 12) {
      hour += 12;
    } else if (period === 'ص' && hour === 12) {
      hour = 0;
    }
    
    // Create a new date object to avoid mutating the original
    const newDate = new Date(date.getTime());
    newDate.setHours(hour, minutes, 0, 0);
    
    console.log('setTimeOnDate debug:', {
      originalDate: date.toLocaleString(),
      timeString: time,
      parsedHour: hour,
      parsedMinutes: minutes,
      period: period,
      newDate: newDate.toLocaleString()
    });
    
    return newDate;
  };

  // Measure and position dropdown
  const showDropdown = (type: 'start' | 'employee' | 'service', ref: React.RefObject<any>) => {
    ref.current?.measure((x: number, y: number, width: number, height: number, pageX: number, pageY: number) => {
      setDropdownPosition({ 
        x: pageX, 
        y: pageY + height + 2
      });
      setActiveDropdown(type);
    });
  };

  // Dropdown render function with precise positioning
  const renderTimeDropdown = (
    onSelect: (val: string) => void,
    onClose: () => void,
    selected: string,
    isStart: boolean,
    customOptions?: string[]
  ) => {
    const dataList = customOptions && customOptions.length > 0 ? customOptions : timeOptions;

    if (dataList.length === 0) {
      return (
        <View style={styles.dropdownContainer}>
          <TouchableWithoutFeedback onPress={onClose}>
            <View style={styles.dropdownBackdrop} />
          </TouchableWithoutFeedback>
          <View style={[styles.dropdownMenuRoot, { padding: 16 }]}>
            <Text style={{ textAlign: 'center', color: '#888', fontFamily: 'NotoNaskhArabic_400Regular' }}>
              لا توجد أوقات متاحة
            </Text>
          </View>
        </View>
      );
    }
    return (
      <View style={styles.dropdownContainer}>
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={styles.dropdownBackdrop} />
        </TouchableWithoutFeedback>
        <View style={[styles.dropdownMenuRoot, isStart && styles.dropdownMenuConnected]}>
          <FlatList
            data={dataList}
            keyExtractor={(item) => item}
            style={{ maxHeight: 240 }}
            showsVerticalScrollIndicator={true}
            indicatorStyle="black"
            initialNumToRender={16}
            maxToRenderPerBatch={20}
            windowSize={7}
            removeClippedSubviews={true}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.dropdownItem,
                  item === selected && styles.dropdownItemSelected,
                ]}
                onPress={() => {
                  onSelect(item);
                  onClose();
                }}
                activeOpacity={0.7}
              >
                {item === selected && (
                  <Ionicons name="checkmark-circle" size={18} color="#9884b4" style={{ marginLeft: 8 }} />
                )}
                <Text style={item === selected ? styles.dropdownItemTextSelected : styles.dropdownItemText}>{item}</Text>
              </TouchableOpacity>
            )}
          />
        </View>
      </View>
    );
  };

  // Employee dropdown render function
  const renderEmployeeDropdown = (
    onSelect: (val: string) => void,
    onClose: () => void,
    selected: string,
    employeeList?: Employee[]
  ) => {
    const list = employeeList && employeeList.length > 0 ? employeeList : employees;
    if (list.length === 0) {
      return (
        <View style={styles.dropdownContainer}>
          <TouchableWithoutFeedback onPress={onClose}>
            <View style={styles.dropdownBackdrop} />
          </TouchableWithoutFeedback>
          <View style={[styles.dropdownMenuRoot, { width: '100%', padding: 16 }]}>
            <Text style={{ textAlign: 'center', color: '#888', fontFamily: 'NotoNaskhArabic_400Regular' }}>
              لا يوجد مقدمو خدمة متاحون
            </Text>
          </View>
        </View>
      );
    }
    return (
      <View style={styles.dropdownContainer}>
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={styles.dropdownBackdrop} />
        </TouchableWithoutFeedback>
        <View style={[styles.dropdownMenuRoot, { width: '100%' }]}>
          <FlatList
            data={list}
            keyExtractor={(item) => item.id}
            style={{ maxHeight: 240 }}
            showsVerticalScrollIndicator={true}
            indicatorStyle="black"
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.dropdownItem,
                  item.id === selected && styles.dropdownItemSelected,
                ]}
                onPress={() => {
                  onSelect(item.id);
                  onClose();
                }}
                activeOpacity={0.7}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                  {item.id === selected && (
                    <Ionicons name="checkmark-circle" size={18} color="#9884b4" style={{ marginLeft: 8 }} />
                  )}
                  <Text style={item.id === selected ? styles.dropdownItemTextSelected : styles.dropdownItemText}>{item.name}</Text>
                </View>
              </TouchableOpacity>
            )}
          />
        </View>
      </View>
    );
  };

  // Service dropdown render function - uses provider's services
  const renderServiceDropdown = (onSelect: (val: string) => void, onClose: () => void, selected: string) => {
    // Use provider's services if available, otherwise fallback to default services
    const services = providerServices.length > 0
      ? providerServices.map(s => ({ id: s.id, name: s.name }))
      : [
          { id: 'makeup', name: 'مكياج' },
          { id: 'hair', name: 'شعر' },
          { id: 'nails', name: 'أظافر' },
          { id: 'other', name: 'أخرى' },
        ];

    return (
      <View style={styles.dropdownContainer}>
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={styles.dropdownBackdrop} />
        </TouchableWithoutFeedback>
        <View style={[styles.dropdownMenuRoot, { width: '100%' }]}>
          <FlatList
            data={services}
            keyExtractor={(item) => item.id}
            style={{ maxHeight: 240 }}
            showsVerticalScrollIndicator={true}
            indicatorStyle="black"
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.dropdownItem,
                  item.id === selected && styles.dropdownItemSelected,
                ]}
                onPress={() => {
                  onSelect(item.id);
                  onClose();
                }}
                activeOpacity={0.7}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                  {item.id === selected && (
                    <Ionicons name="checkmark-circle" size={18} color="#9884b4" style={{ marginLeft: 8 }} />
                  )}
                  <Text style={item.id === selected ? styles.dropdownItemTextSelected : styles.dropdownItemText}>{item.name}</Text>
                </View>
              </TouchableOpacity>
            )}
          />
        </View>
      </View>
    );
  };

  // Show loading screen while fonts are loading
  if (!fontsLoaded) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>جاري التحميل...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <AppHeader />
      {selectedClient && (
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, backgroundColor: 'rgba(152, 132, 180, 0.1)', borderBottomWidth: 1, borderBottomColor: 'rgba(152, 132, 180, 0.2)' }}>
          <Ionicons name="person-outline" size={18} color="#9884b4" />
          <Text style={{ marginLeft: 8, color: '#9884b4', fontFamily: 'NotoNaskhArabic_600SemiBold' }}>العميلة: {selectedClient.name}</Text>
          <View style={{ flex: 1 }} />
          <TouchableOpacity 
            onPress={() => {
              setSelectedClient(null);
              setNewEvent((prev) => ({ ...prev, title: '', clientId: undefined, clientName: undefined }));
            }} 
            style={{ padding: 8 }}
            activeOpacity={0.7}
          >
            <Ionicons name="close-circle" size={20} color="#9884b4" />
          </TouchableOpacity>
        </View>
      )}
      {!isSearchMode ? (
        <View style={[styles.header, I18nManager.isRTL && { flexDirection: 'row-reverse' }]}>
          {/* Controls stay in logical order inside LTR box; row-reverse swaps vs clock in RTL */}
          <View style={[styles.headerControls, CALENDAR_LTR_ROW]}>
            {/* Mode toggle — شكل عصري بأيقونات فقط */}
            <View style={styles.modeToggle}>
              <Pressable
                style={({ pressed }) => [
                  styles.modeToggleSegment,
                  viewMode === 'calendar' && styles.modeToggleSegmentActive,
                  pressed && styles.modeToggleSegmentPressed,
                ]}
                onPress={handleSetCalendarMode}
                android_ripple={{ color: 'rgba(152,132,180,0.22)' }}
              >
                <Ionicons
                  name={viewMode === 'calendar' ? 'calendar' : 'calendar-outline'}
                  size={17}
                  color={
                    viewMode === 'calendar'
                      ? DesignSystem.colors.primary
                      : DesignSystem.colors.calendarSecondary
                  }
                />
              </Pressable>
              <Pressable
                style={({ pressed }) => [
                  styles.modeToggleSegment,
                  viewMode === 'appointments' && styles.modeToggleSegmentActive,
                  pressed && styles.modeToggleSegmentPressed,
                ]}
                onPress={handleSetAppointmentsMode}
                android_ripple={{ color: 'rgba(152,132,180,0.22)' }}
              >
                <Ionicons
                  name={viewMode === 'appointments' ? 'list' : 'list-outline'}
                  size={17}
                  color={
                    viewMode === 'appointments'
                      ? DesignSystem.colors.primary
                      : DesignSystem.colors.calendarSecondary
                  }
                />
              </Pressable>
            </View>
            
            {/* Calendar Type Toggle */}
            <TouchableOpacity onPress={toggleCalendarType} style={styles.calendarTypeButton}>
              <Text style={styles.calendarTypeButtonText}>
                {calendarType === 'hijri' ? 'هجري' : 'ميلادي'}
              </Text>
            </TouchableOpacity>
            
            {/* View Selector Dropdown */}
            <View style={styles.viewDropdownContainer}>
              <TouchableOpacity 
                ref={viewDropdownButtonRef}
                style={styles.viewDropdownButton}
                onPress={() => {
                  if (viewDropdownButtonRef.current) {
                    viewDropdownButtonRef.current.measureInWindow((x: number, y: number, width: number, height: number) => {
                      setViewDropdownLayout({ x, y, width, height });
                      setShowViewDropdown(true);
                    });
                  } else {
                    setShowViewDropdown(!showViewDropdown);
                  }
                }}
              >
                <Text style={styles.viewDropdownButtonText}>
                  {mode === 'day' ? 'يوم' : mode === 'week' ? 'أسبوع' : 'شهر'}
                </Text>
                <Ionicons name="chevron-down" size={18} color={DesignSystem.colors.calendarSecondary} />
              </TouchableOpacity>
            </View>
            
            <Modal
              visible={showViewDropdown}
              transparent={true}
              animationType="fade"
              onRequestClose={() => setShowViewDropdown(false)}
            >
              <TouchableWithoutFeedback onPress={() => setShowViewDropdown(false)}>
                <View style={styles.viewDropdownModalBackdrop}>
                  <View 
                    style={[
                      styles.viewDropdownMenu,
                      viewDropdownLayout && {
                        position: 'absolute',
                        top: viewDropdownLayout.y + viewDropdownLayout.height + 4,
                        left: viewDropdownLayout.x,
                        width: viewDropdownLayout.width,
                      }
                    ]}
                    onStartShouldSetResponder={() => true}
                  >
                    <TouchableOpacity 
                      style={[styles.viewDropdownItem, mode === 'day' && styles.viewDropdownItemActive]}
                      onPress={() => {
                        setMode('day');
                        setShowViewDropdown(false);
                      }}
                    >
                      <Text style={[styles.viewDropdownItemText, mode === 'day' && styles.viewDropdownItemTextActive]}>يوم</Text>
                    </TouchableOpacity>
                    <TouchableOpacity 
                      style={[styles.viewDropdownItem, mode === 'week' && styles.viewDropdownItemActive]}
                      onPress={() => {
                        setMode('week');
                        setShowViewDropdown(false);
                      }}
                    >
                      <Text style={[styles.viewDropdownItemText, mode === 'week' && styles.viewDropdownItemTextActive]}>أسبوع</Text>
                    </TouchableOpacity>
                    <TouchableOpacity 
                      style={[styles.viewDropdownItem, mode === 'month' && styles.viewDropdownItemActive]}
                      onPress={() => {
                        setMode('month');
                        setShowViewDropdown(false);
                      }}
                    >
                      <Text style={[styles.viewDropdownItemText, mode === 'month' && styles.viewDropdownItemTextActive]}>شهر</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableWithoutFeedback>
            </Modal>
          </View>
          
          {/* Right side - Working Hours Button */}
          <TouchableOpacity 
            onPress={async () => {
              if (hoursMode === 'hours') {
                // When switching back to schedule, reload working hours
                await refreshWorkingHours();
              }
              setHoursMode(hoursMode === 'hours' ? 'schedule' : 'hours');
            }}
            style={styles.headerIcon}
            activeOpacity={0.7}
          >
            <Ionicons name="time-outline" size={22} color={DesignSystem.colors.calendarSecondary} />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.searchHeader}>
          {/* Google-style Search Bar */}
          <View style={styles.googleSearchContainer}>
            {/* Left Side - Dropdown Icon */}
            <TouchableOpacity style={styles.dropdownIcon}>
              <Ionicons name="chevron-down" size={20} color={DesignSystem.colors.calendarSecondary} />
            </TouchableOpacity>
            
            {/* Search Input */}
            <TextInput
              style={styles.googleSearchInput}
              placeholder="البحث في الأحداث..."
              placeholderTextColor={DesignSystem.colors.calendarSecondary}
              value={searchQuery}
              onChangeText={handleSearchQueryChange}
              autoFocus={true}
            />
            
            {/* Clear Button (X) */}
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearButton}>
                <Ionicons name="close" size={20} color={DesignSystem.colors.calendarSecondary} />
              </TouchableOpacity>
            )}
            
            {/* Right Side - Search Icon */}
            <TouchableOpacity style={styles.searchIconButton}>
              <Ionicons name="search" size={20} color={DesignSystem.colors.calendarSecondary} />
            </TouchableOpacity>
          </View>
          
          {/* Cancel Button */}
          <TouchableOpacity onPress={handleSearchCancel} style={styles.cancelButton}>
            <Text style={styles.cancelButtonText}>إلغاء</Text>
          </TouchableOpacity>
          
          {/* Google-style Search Results Dropdown */}
          {searchQuery.trim() !== '' && searchResults.length > 0 && (
            <View style={styles.googleSearchResults}>
              <FlatList
                data={searchResults}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => {
                  const employee = employees.find(emp => emp.id === item.employeeId);
                  return (
                    <TouchableOpacity 
                      style={styles.googleSearchResultItem}
                      onPress={() => handleSearchResultPress(item)}
                    >
                      {/* Left Side - Avatar */}
                      <View style={styles.searchResultAvatar}>
                        <Ionicons name="person" size={20} color="#999" />
                      </View>
                      
                      {/* Center - Content */}
                      <View style={styles.searchResultContent}>
                        <Text style={styles.searchResultTitle}>
                          {item.clientName && item.title 
                            ? `${item.clientName} - ${item.title}${item.numberOfPeople && item.numberOfPeople > 1 ? ` (${item.numberOfPeople})` : ''}`
                            : `${item.clientName || item.title || 'موعد'}${item.numberOfPeople && item.numberOfPeople > 1 ? ` (${item.numberOfPeople})` : ''}`}
                        </Text>
                        <Text style={styles.searchResultSubtitle}>
                          {formatTimeRange(item.start, item.end)} • {formatEventDate(item.start)}
                          {employee && ` • ${employee.name}`}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                }}
                style={styles.googleSearchResultsList}
              />
            </View>
          )}
        </View>
      )}
      

      


      {/* Content */}
      {hoursMode === 'schedule' ? (
        viewMode === 'calendar' ? (
        <>
          {mode === 'day' ? (
            <View style={styles.dayViewWrapper}>
              <CustomDayView
                events={visibleEvents}
                employees={employees}
                selectedDate={selectedDate}
                displayDate={displayDate}
                calendarType={calendarType}
                gregorianToHijri={gregorianToHijri}
                getHijriMonthName={getHijriMonthName}
                getWesternMonthName={getWesternMonthName}
                onPressCell={handlePressCell}
                onPressEvent={handlePressEvent}
                onPreviousDay={goToPreviousDay}
                onNextDay={goToNextDay}
                onGoToToday={goToToday}
                onShowDatePicker={() => setShowDatePicker(true)}
                cellRefs={cellRefs}
                showPopoverForCell={showPopoverForCell}
                isWithinWorkingHours={isWithinWorkingHoursSync}
                isDateBookable={isDateBookable}
                onSearchPress={handleSearchPress}
                onMoveEvent={async (eventId, newStart, newEnd, newEmployeeId) => {
                  // Check if expert can move this event (only their own events)
                  const event = visibleEvents.find(e => e.id === eventId);
                  if (!event) return;
                  
                  // STRICT: Check if new date is within max booking period
                  const dateCheck = isDateBookable(newStart, newEmployeeId);
                  if (!dateCheck.allowed) {
                    const reason = dateCheck.reason?.includes('لا يمكن الحجز بعد') 
                      ? 'هذا الحجز خارج فترة الإتاحة للحجوزات'
                      : (dateCheck.reason || 'لا يمكن الحجز في هذا التاريخ');
                    Alert.alert('غير متاح', reason);
                    setDraggingEventId(null);
                    return;
                  }
                  
                  // Get fresh user data to ensure we have the latest state (important when switching accounts)
                  const freshUser = authApi.getCurrentUser();
                  const freshIsAdmin = freshUser.role === 'admin';
                  const freshIsExpert = freshUser.role === 'expert';
                  const freshEmployeeId = freshUser.employeeId || null;
                  
                  // Convert both to strings for comparison
                  const eventEmpId = String(event.employeeId || '');
                  const currentEmpId = String(freshEmployeeId || '');
                  const canMove = freshIsAdmin || (freshIsExpert && eventEmpId === currentEmpId && currentEmpId !== '');
                  
                  if (!canMove) {
                    Alert.alert('غير مصرح', 'لا يمكنك تعديل مواعيد الخبيرات الأخريات.');
                    setDraggingEventId(null);
                    return;
                  }
                  
                  // Configure layout animation for smooth transition
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  
                  // Update in API / Firestore
                  try {
                    await calendarApi.updateEvent(eventId, { start: newStart, end: newEnd, employeeId: newEmployeeId });
                  } catch (error) {
                    console.error('Failed to update event in API:', error);
                  }
                  // لا نحدّث events محلياً هنا؛ useBookings سيلتقط التغيير من الاشتراك
                  
                  // Clear dragging state after animation is configured
                  setDraggingEventId(null);
                }}
                onDragStateChange={setIsAnyEventDragging}
                isAnyEventDragging={isAnyEventDragging}
                draggingEventId={draggingEventId}
                setDraggingEventId={setDraggingEventId}
              />
            </View>
          ) : mode === 'week' ? (
            <View style={styles.dayViewWrapper}>
              <CustomWeekView
                events={visibleEvents}
                employees={employees}
                selectedDate={selectedDate}
                displayDate={displayDate}
                calendarType={calendarType}
                gregorianToHijri={gregorianToHijri}
                getHijriMonthName={getHijriMonthName}
                getWesternMonthName={getWesternMonthName}
                onPressCell={handlePressCell}
                onPressEvent={handlePressEvent}
                onPreviousWeek={goToPreviousWeek}
                onNextWeek={goToNextWeek}
                onGoToToday={goToToday}
                onShowDatePicker={() => setShowDatePicker(true)}
                cellRefs={cellRefs}
                showPopoverForCell={showPopoverForCell}
                onSearchPress={handleSearchPress}
                isWithinWorkingHours={isWithinWorkingHoursSync}
                isDateBookable={isDateBookable}
                onMoveEvent={async (eventId, newStart, newEnd, newEmployeeId) => {
                  // Check if expert can move this event (only their own events)
                  const event = visibleEvents.find(e => e.id === eventId);
                  if (!event) return;
                  
                  // STRICT: Check if new date is within max booking period
                  const dateCheck = isDateBookable(newStart, newEmployeeId);
                  if (!dateCheck.allowed) {
                    const reason = dateCheck.reason?.includes('لا يمكن الحجز بعد') 
                      ? 'هذا الحجز خارج فترة الإتاحة للحجوزات'
                      : (dateCheck.reason || 'لا يمكن الحجز في هذا التاريخ');
                    Alert.alert('غير متاح', reason);
                    setDraggingEventId(null);
                    return;
                  }
                  
                  // Get fresh user data to ensure we have the latest state (important when switching accounts)
                  const freshUser = authApi.getCurrentUser();
                  const freshIsAdmin = freshUser.role === 'admin';
                  const freshIsExpert = freshUser.role === 'expert';
                  const freshEmployeeId = freshUser.employeeId || null;
                  
                  // Convert both to strings for comparison
                  const eventEmpId = String(event.employeeId || '');
                  const currentEmpId = String(freshEmployeeId || '');
                  const canMove = freshIsAdmin || (freshIsExpert && eventEmpId === currentEmpId && currentEmpId !== '');
                  
                  if (!canMove) {
                    Alert.alert('غير مصرح', 'لا يمكنك تعديل مواعيد الخبيرات الأخريات.');
                    setDraggingEventId(null);
                    return;
                  }
                  
                  // Configure layout animation for smooth transition
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  
                  // Update in API / Firestore
                  try {
                    await calendarApi.updateEvent(eventId, { start: newStart, end: newEnd, employeeId: newEmployeeId });
                  } catch (error) {
                    console.error('Failed to update event in API:', error);
                  }
                  // لا نحدّث events محلياً هنا؛ useBookings سيلتقط التغيير من الاشتراك
                  
                  // Clear dragging state after animation is configured
                  setDraggingEventId(null);
                }}
                onDragStateChange={setIsAnyEventDragging}
                isAnyEventDragging={isAnyEventDragging}
                draggingEventId={draggingEventId}
                setDraggingEventId={setDraggingEventId}
              />
            </View>
          ) : (
            <View style={styles.dayViewWrapper}>
              <CustomMonthView
                events={visibleEvents}
                selectedDate={selectedDate}
                currentMonth={currentMonth}
                calendarType={calendarType}
                gregorianToHijri={gregorianToHijri}
                getGregorianMonthName={getGregorianMonthName}
                getHijriMonthLength={getHijriMonthLength}
                generateHijriMonthDays={generateHijriMonthDays}
                generateGregorianMonthDays={generateGregorianMonthDays}
                hijriCurrentMonth={hijriCurrentMonth}
                onPressCell={handlePressCell}
                onPressEvent={handlePressEvent}
                onPreviousMonth={goToPreviousMonth}
                onNextMonth={goToNextMonth}
                onPreviousYear={goToPreviousYear}
                onNextYear={goToNextYear}
                onGoToToday={goToToday}
                onSearchPress={handleSearchPress}
              />
            </View>
          )}
        </>
      ) : (
        /* Appointments List View - Shows appointments for selected date only */
        <View style={styles.appointmentsListContainer}>
          <View style={styles.appointmentsListHeader}>
            <View>
              <Text style={styles.appointmentsListTitle}>المواعيد</Text>
              <Text style={[styles.appointmentsListSubtitle, { marginTop: 4, fontSize: 12 }]}>
                {(() => {
                  const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
                  const monthNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
                  const dayName = dayNames[selectedDate.getDay()];
                  const day = selectedDate.getDate();
                  const month = monthNames[selectedDate.getMonth()];
                  return `${dayName} ${day} ${month}`;
                })()}
              </Text>
            </View>
            <Text style={styles.appointmentsListSubtitle}>
              {(() => {
                // Helper function to normalize dates to local date string (YYYY-MM-DD) for comparison
                const getLocalDateString = (d: Date): string => {
                  const year = d.getFullYear();
                  const month = d.getMonth();
                  const day = d.getDate();
                  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                };
                
                // Filter events for selected date only
                const selectedDateString = getLocalDateString(selectedDate);
                const filteredEvents = visibleEvents.filter(event => {
                  const eventStart = new Date(event.start);
                  const eventDateString = getLocalDateString(eventStart);
                  return eventDateString === selectedDateString;
                });
                
                return filteredEvents.length;
              })()} موعد
            </Text>
          </View>
          
          <FlatList
            // CRITICAL: Filter appointments to show only those for the selected date
            // This keeps the appointments list synchronized with the calendar view
            data={(() => {
              // Helper function to normalize dates to local date string (YYYY-MM-DD) for comparison
              const getLocalDateString = (d: Date): string => {
                const year = d.getFullYear();
                const month = d.getMonth();
                const day = d.getDate();
                return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              };
              
              // Filter events for selected date only
              const selectedDateString = getLocalDateString(selectedDate);
              const filteredEvents = visibleEvents.filter(event => {
                const eventStart = new Date(event.start);
                const eventDateString = getLocalDateString(eventStart);
                return eventDateString === selectedDateString;
              });
              
              console.log('📋 Appointments List View:', {
                selectedDate: selectedDateString,
                totalEvents: events.length,
                filteredEvents: filteredEvents.length,
                events: filteredEvents.map(e => ({
                  id: e.id,
                  clientName: (e as any).clientName,
                  start: new Date(e.start).toLocaleString(),
                })),
              });
              
              // Sort by start time (earliest first)
              return filteredEvents.sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
            })()}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => {
              // Try multiple methods to find employee name
              let employeeName: string | undefined;
              
              // CRITICAL: providerId in booking is the team member ID (e.g., "team_1769961327959")
              // This matches the IDs in employees array (from stylist.team)
              const providerId = (item as any).providerId;
              
              console.log('🔍 Finding employee name for appointment:', {
                appointmentId: item.id,
                employeeId: item.employeeId, // This is stylistId (salon ID)
                providerId: providerId, // This is the team member ID - USE THIS!
                eventEmployeeName: (item as any).employeeName,
                availableEmployees: employees.map(e => ({ id: e.id, name: e.name })),
              });
              
              // Method 1: Use providerId to find employee in team array (employees)
              // CRITICAL: providerId matches team member IDs, so search using providerId first!
              if (!employeeName && providerId) {
                console.log('🔍 Method 1: Searching in employees array using providerId:', providerId);
                const employee = employees.find(emp => emp.id === providerId);
                if (employee?.name) {
                  employeeName = employee.name;
                  console.log('✅ Method 1: Found employee name using providerId:', employeeName);
                } else {
                  console.log('❌ Method 1: providerId not found in employees array');
                  console.log('   Searching for:', providerId);
                  console.log('   Available IDs:', employees.map(e => e.id));
                }
              }
              
              // Method 2: Use employeeName directly from event (from providerName in booking)
              if (!employeeName && (item as any).employeeName) {
                employeeName = (item as any).employeeName;
                console.log('✅ Method 2: Found employeeName from event (providerName):', employeeName);
              }
              
              // Method 3: Find employee in employees array by employeeId (stylistId - less reliable)
              if (!employeeName && item.employeeId) {
                console.log('🔍 Method 3: Searching in employees array for employeeId (stylistId):', item.employeeId);
                const employee = employees.find(emp => emp.id === item.employeeId);
                if (employee?.name) {
                  employeeName = employee.name;
                  console.log('✅ Method 3: Found employee name using employeeId:', employeeName);
                } else {
                  console.log('❌ Method 3: employeeId (stylistId) not found in employees array');
                }
              }
              
              // Method 3: Try to find in employeeNameMap (if attached to events)
              // CRITICAL: employeeNameMap uses stylistId (from booking) as key, not team ID
              // So we should search using item.employeeId (which is stylistId from booking)
              if (!employeeName && item.employeeId) {
                console.log('🔍 Method 3: Searching in employeeNameMap for employeeId (stylistId):', item.employeeId);
                const eventsArray = events;
                const anyEvent = eventsArray.find((e: any) => e.__employeeNameMap) as any;
                const employeeNameMap = anyEvent?.__employeeNameMap as Map<string, string> | undefined;
                if (employeeNameMap) {
                  console.log('📋 employeeNameMap contents:', Array.from(employeeNameMap.entries()));
                  console.log('🔍 Searching for key:', item.employeeId);
                  console.log('🔍 Map has key?', employeeNameMap.has(item.employeeId));
                  
                  if (employeeNameMap.has(item.employeeId)) {
                    employeeName = employeeNameMap.get(item.employeeId);
                    console.log('✅ Method 3: Found employee name from map:', employeeName);
                  } else {
                    console.log('❌ Method 3: employeeId not found in map.');
                    console.log('   Searching for:', item.employeeId);
                    console.log('   Map keys:', Array.from(employeeNameMap.keys()));
                    console.log('   Key comparison:', Array.from(employeeNameMap.keys()).map(k => ({
                      key: k,
                      matches: k === item.employeeId,
                      keyType: typeof k,
                      keyLength: k?.length,
                      searchType: typeof item.employeeId,
                      searchLength: item.employeeId?.length,
                    })));
                  }
                } else {
                  console.log('❌ Method 3: employeeNameMap not found in events');
                }
              }
              
              // Method 4: Try to find by providerId if it exists
              if (!employeeName && (item as any).providerId) {
                console.log('🔍 Method 4: Searching by providerId:', (item as any).providerId);
                const employee = employees.find(emp => emp.id === (item as any).providerId);
                if (employee?.name) {
                  employeeName = employee.name;
                  console.log('✅ Method 4: Found employee name by providerId:', employeeName);
                } else {
                  console.log('❌ Method 4: No match found for providerId');
                }
              }
              
              // Final fallback: If providerName is missing, use first available employee or better message
              if (!employeeName) {
                console.warn('⚠️ ⚠️ ⚠️ COULD NOT FIND EMPLOYEE NAME - ALL METHODS FAILED:', {
                  appointmentId: item.id,
                  employeeId: item.employeeId,
                  providerId: (item as any).providerId,
                  eventEmployeeName: (item as any).employeeName,
                  eventProviderName: (item as any).providerName,
                  availableEmployeeIds: employees.map(e => e.id),
                  availableEmployeeNames: employees.map(e => e.name),
                  employeeIdType: typeof item.employeeId,
                  employeeIdLength: item.employeeId?.length,
                });
                
                // CRITICAL FIX: If providerName is missing in booking, we can't find the name
                // The real fix is to ensure providerName is saved in bookings
                // For now, use first employee name as temporary fallback (better than showing ID)
                if (employees.length > 0) {
                  employeeName = employees[0].name;
                  console.log('⚠️ Using first available employee name as temporary fallback:', employeeName);
                  console.log('⚠️ NOTE: This booking is missing providerName in Firestore!');
                  console.log('⚠️ Please update the booking document to include providerName field.');
                } else {
                  employeeName = 'موظف غير معروف';
                }
              }
              
              console.log('✅ Final employeeName:', employeeName);
              
              // Check if user can delete (for status update permission)
              const eventEmpId = String(item.employeeId || '');
              const currentEmpId = String(user?.employeeId || '');
              const canDeleteItem = isAdmin || (isExpert && eventEmpId === currentEmpId && currentEmpId !== '');
              
              return (
                <AppointmentCard
                  key={item.id}
                  event={item}
                  employeeName={employeeName}
                  canUpdateStatus={canDeleteItem}
                  onPress={handlePressEvent}
                  onStatusPress={(event) => {
                    setSelectedEventForStatus(event);
                    setStatusModalVisible(true);
                  }}
                  formatDate={formatEventDate}
                  variant="calendar"
                />
              );
            }}
            style={styles.appointmentsList}
          />
        </View>
        )
      ) : (
        <View style={{ flex: 1 }}>
          <WorkingHoursView employeeId={employees[0]?.id || '1'} />
        </View>
      )}
      
      {/* Floating Action Button - hidden in Working Hours mode; LTR host keeps physical bottom-right */}
      {hoursMode === 'schedule' && (
      <View style={styles.fabHost} pointerEvents="box-none">
      <TouchableOpacity
        style={styles.fab}
        onPress={() => {
          // Create appointment on the CURRENT visible day/page (not tomorrow).
          const baseDay = new Date(selectedDate);
          baseDay.setHours(10, 0, 0, 0);

          // If current page is today and 10:00 is already too near/past, move to >= 2h from now.
          let appointmentTime = new Date(baseDay);
          const now = new Date();
          const twoHoursFromNow = roundToNearestQuarter(
            new Date(now.getTime() + 2 * 60 * 60 * 1000)
          );
          if (appointmentTime <= twoHoursFromNow) {
            appointmentTime = new Date(twoHoursFromNow);
          }
          
          const { durationMinutes: defaultServiceDuration } = getDefaultServiceSpec();
          const numberOfPeople = 1;
          const totalDurationMinutes = defaultServiceDuration * numberOfPeople;
          
          setNewEvent({
            title: '',
            start: appointmentTime,
            end: addMinutes(appointmentTime, totalDurationMinutes),
            type: '',
            serviceName: undefined,
            notes: '',
            employeeId: '',
            numberOfPeople: numberOfPeople,
          });
          setShouldReopenAddModal(false); // Reset when opening from FAB
          setModalVisible(true);
        }}
        activeOpacity={0.8}
      >
        <Ionicons name="add" size={28} color="#fff" />
      </TouchableOpacity>
      </View>
      )}
      
      {/* Add Event Modal - Glassmorphism Style */}
      <GlassModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        style={{ width: '90%', maxWidth: 500, maxHeight: '80%' }}
      >
        <View style={styles.glassModalContent}>
            <Text style={styles.modalTitle}>إضافة موعد</Text>
            <ScrollView
              style={styles.addAppointmentFormScroll}
              contentContainerStyle={styles.addAppointmentFormScrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator
            >
            <Text style={styles.label}>الخدمة</Text>
            <View style={{ position: 'relative', marginBottom: 12 }}>
              <TouchableOpacity
                ref={serviceRef}
                style={[styles.timeInput, activeDropdown === 'service' && styles.timeInputActive]}
                onPress={() => showDropdown('service', serviceRef)}
                activeOpacity={0.7}
              >
                <Text style={styles.timeInputText}>
                  {selectedServiceLabel}
                </Text>
                <View style={styles.timeInputIconDivider}>
                  <Ionicons 
                    name={activeDropdown === 'service' ? "chevron-up" : "chevron-down"} 
                    size={20} 
                    color="rgba(152, 132, 180, 0.6)" 
                  />
                </View>
              </TouchableOpacity>
              {activeDropdown === 'service' && renderServiceDropdown(
                (val) => {
                  const selectedService = providerServices.find(s => s.id === val);
                  const baseDurationMinutes = selectedService?.durationMinutes || 60;
                  const serviceName = selectedService?.name || getTypeName(val);
                  const numberOfPeople = newEvent.numberOfPeople || 1;
                  const totalDurationMinutes = baseDurationMinutes * numberOfPeople;
                  let keepEmployeeId = '';
                  if (selectedService && providerProfile?.team) {
                    const day = new Date(newEvent.start);
                    const ok = providerProfile.team.filter((m) => {
                      if (!teamMemberOffersService(toTeamMemberForBooking(m), selectedService)) return false;
                      if (isMemberOffOnDate(toTeamMemberForBooking(m), day)) return false;
                      return true;
                    });
                    if (newEvent.employeeId && ok.some((m) => m.id === newEvent.employeeId)) {
                      keepEmployeeId = newEvent.employeeId;
                    }
                  }
                  let nextStart = newEvent.start;
                  let nextEnd = addMinutes(newEvent.start, totalDurationMinutes);
                  if (keepEmployeeId && selectedService && providerProfile?.team) {
                    const member = providerProfile.team.find((t) => t.id === keepEmployeeId);
                    if (member) {
                      const day = new Date(
                        newEvent.start.getFullYear(),
                        newEvent.start.getMonth(),
                        newEvent.start.getDate()
                      );
                      const slotDur = selectedService.durationMinutes * numberOfPeople;
                      const dates = buildManualBookingSlotDates({
                        day,
                        member: toTeamMemberForBooking(member),
                        slotDurationMinutes: slotDur,
                        bufferMinutes: providerProfile.bufferTimeMinutes ?? 0,
                        events: events.map((e) => ({
                          start: e.start,
                          end: e.end,
                          employeeId: e.employeeId,
                          bookingStatus: e.bookingStatus,
                        })),
                        employeeId: keepEmployeeId,
                      });
                      if (dates[0]) {
                        nextStart = dates[0];
                        nextEnd = addMinutes(nextStart, slotDur);
                      }
                    }
                  } else if (!keepEmployeeId) {
                    nextEnd = addMinutes(newEvent.start, totalDurationMinutes);
                  }
                  setNewEvent({
                    ...newEvent,
                    type: val as any,
                    serviceName,
                    employeeId: keepEmployeeId,
                    start: nextStart,
                    end: nextEnd,
                  });
                  setActiveDropdown(null);
                },
                () => setActiveDropdown(null),
                newEvent.type || ''
              )}
            </View>
            {!newEvent.type ? (
              <Text style={{ color: '#888', fontFamily: 'NotoNaskhArabic_400Regular', marginBottom: 12, textAlign: 'right' }}>
                اختر الخدمة أولاً لعرض الخبيرات المتاحة والأوقات حسب جدول كل خبيرة.
              </Text>
            ) : (
              <>
            {supportsBothServiceTypes && (
              <View style={{ marginBottom: 12 }}>
                <Text style={styles.label}>مكان الخدمة</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    style={[
                      styles.serviceTypeOptionBtn,
                      (newEvent.serviceType || 'location') === 'location' && styles.serviceTypeOptionBtnActive,
                    ]}
                    onPress={() => setNewEvent((prev) => ({ ...prev, serviceType: 'location' }))}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.serviceTypeOptionText,
                        (newEvent.serviceType || 'location') === 'location' && styles.serviceTypeOptionTextActive,
                      ]}
                    >
                      بالموقع
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.serviceTypeOptionBtn,
                      (newEvent.serviceType || 'location') === 'home' && styles.serviceTypeOptionBtnActive,
                    ]}
                    onPress={() => setNewEvent((prev) => ({ ...prev, serviceType: 'home' }))}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.serviceTypeOptionText,
                        (newEvent.serviceType || 'location') === 'home' && styles.serviceTypeOptionTextActive,
                      ]}
                    >
                      منزلي
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
            <Text style={styles.label}>العميلة</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <View style={{ flex: 1, paddingVertical: 12, paddingHorizontal: 12, borderRadius: 8, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e9ecef' }}>
                <Text style={{ color: (selectedClient || newEvent.clientName) ? '#333' : '#999', fontFamily: 'NotoNaskhArabic_400Regular' }}>
                  {selectedClient?.name || newEvent.clientName || 'لم يتم اختيار عميل'}
                </Text>
              </View>
              <TouchableOpacity 
                onPress={() => {
                  // iOS/React Native modal stacking can ignore opening a second modal over current one.
                  // Close booking modal first, then open client picker, and reopen after selection.
                  setShouldReopenAddModal(true);
                  setModalVisible(false);
                  setTimeout(() => setClientPickerOpen(true), 120);
                }} 
                style={{ paddingHorizontal: 12, paddingVertical: 12, borderRadius: 8, borderWidth: 1, borderColor: '#999', backgroundColor: 'rgba(153, 153, 153, 0.1)' }}
                activeOpacity={0.7}
              >
                <Text style={{ color: '#666', fontFamily: 'NotoNaskhArabic_500Medium' }}>{selectedClient ? 'تغيير' : 'اختيار'}</Text>
              </TouchableOpacity>
            </View>
            <TextInput
              style={[styles.input, { marginBottom: 12 }]}
              placeholder="أو اكتبي اسم عميلة جديدة"
              value={selectedClient ? '' : (newEvent.clientName || '')}
              onChangeText={(text) => {
                setSelectedClient(null);
                setNewEvent((prev) => ({
                  ...prev,
                  clientId: undefined,
                  clientName: text.trim() ? text : undefined,
                }));
              }}
              textAlign="right"
            />
            <Text style={styles.label}>الخبيرة</Text>
            <View style={{ position: 'relative', marginBottom: 12 }}>
              <TouchableOpacity
                ref={employeeRef}
                style={[styles.timeInput, activeDropdown === 'employee' && styles.timeInputActive]}
                onPress={() => showDropdown('employee', employeeRef)}
                activeOpacity={0.7}
              >
                <Text style={styles.timeInputText}>
                  {selectedEmployeeLabel}
                </Text>
                <View style={styles.timeInputIconDivider}>
                  <Ionicons 
                    name={activeDropdown === 'employee' ? "chevron-up" : "chevron-down"} 
                    size={20} 
                    color="rgba(152, 132, 180, 0.6)" 
                  />
                </View>
              </TouchableOpacity>
              {activeDropdown === 'employee' && renderEmployeeDropdown(
                (val) => {
                  const svc = providerServices.find(s => s.id === newEvent.type);
                  if (!svc || !providerProfile?.team) {
                    setNewEvent({ ...newEvent, employeeId: val });
                    setActiveDropdown(null);
                    return;
                  }
                  const member = providerProfile.team.find((t) => t.id === val);
                  if (!member) {
                    setNewEvent({ ...newEvent, employeeId: val });
                    setActiveDropdown(null);
                    return;
                  }
                  const slotDur = svc.durationMinutes * (newEvent.numberOfPeople || 1);
                  const day = new Date(
                    newEvent.start.getFullYear(),
                    newEvent.start.getMonth(),
                    newEvent.start.getDate()
                  );
                  const dates = buildManualBookingSlotDates({
                    day,
                    member: toTeamMemberForBooking(member),
                    slotDurationMinutes: slotDur,
                    bufferMinutes: providerProfile.bufferTimeMinutes ?? 0,
                    events: events.map((e) => ({
                      start: e.start,
                      end: e.end,
                      employeeId: e.employeeId,
                      bookingStatus: e.bookingStatus,
                    })),
                    employeeId: val,
                  });
                  const first = dates[0] ?? newEvent.start;
                  const newEnd = addMinutes(first, slotDur);
                  setNewEvent({
                    ...newEvent,
                    employeeId: val,
                    start: first,
                    end: newEnd,
                  });
                  setActiveDropdown(null);
                },
                () => setActiveDropdown(null),
                newEvent.employeeId,
                eligibleManualBookingEmployees
              )}
            </View>
            {eligibleManualBookingEmployees.length === 0 && (
              <Text style={{ color: '#c62828', fontSize: 13, marginBottom: 8, textAlign: 'right', fontFamily: 'NotoNaskhArabic_400Regular' }}>
                لا توجد خبيرة متاحة لهذه الخدمة في هذا اليوم (تحقق من مجموعات الخدمات أو الإجازات).
              </Text>
            )}
            <Text style={styles.label}>وقت البداية</Text>
            <View style={{ position: 'relative', marginBottom: 12 }}>
              <TouchableOpacity
                ref={startTimeRef}
                style={[
                  styles.timeInput,
                  activeDropdown === 'start' && styles.timeInputActive,
                  activeDropdown === 'start' && styles.timeInputConnected,
                  (!newEvent.employeeId || (manualBookingSlotLabels?.length ?? 0) === 0) && { opacity: 0.55 },
                ]}
                onPress={() => {
                  if (!newEvent.employeeId) return;
                  showDropdown('start', startTimeRef);
                }}
                activeOpacity={0.7}
                disabled={!newEvent.employeeId || (manualBookingSlotLabels?.length ?? 0) === 0}
              >
                <Text style={styles.timeInputText}>
                  {selectedStartTimeLabel}
                </Text>
                <View style={styles.timeInputIconDivider}>
                  <Ionicons 
                    name={activeDropdown === 'start' ? "chevron-up" : "time-outline"} 
                    size={20} 
                    color="rgba(180, 132, 132, 0.6)" 
                  />
                </View>
              </TouchableOpacity>
              {activeDropdown === 'start' && renderTimeDropdown(
                (val) => {
                  const newStartTime = setTimeOnDate(newEvent.start, val);
                  const selectedService = newEvent.type ? providerServices.find(s => s.id === newEvent.type) : null;
                  const baseDurationMinutes = selectedService?.durationMinutes || 60;
                  const numberOfPeople = newEvent.numberOfPeople || 1;
                  const totalDurationMinutes = baseDurationMinutes * numberOfPeople;
                  const newEnd = addMinutes(newStartTime, totalDurationMinutes);
                  setNewEvent({
                    ...newEvent,
                    start: newStartTime,
                    end: newEnd,
                  });
                  setActiveDropdown(null);
                },
                () => setActiveDropdown(null),
                getTimeString(newEvent.start),
                true,
                (manualBookingSlotLabels?.length ?? 0) > 0 ? manualBookingSlotLabels : undefined
              )}
            </View>
            <Text style={styles.label}>عدد الأشخاص</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
              <TouchableOpacity
                onPress={() => {
                  if (newEvent.numberOfPeople > 1) {
                    const newNumberOfPeople = newEvent.numberOfPeople - 1;
                    const selectedService = newEvent.type ? providerServices.find(s => s.id === newEvent.type) : null;
                    const baseDurationMinutes = selectedService?.durationMinutes || 60;
                    const totalDurationMinutes = baseDurationMinutes * newNumberOfPeople;
                    let nextStart = newEvent.start;
                    let nextEnd = addMinutes(newEvent.start, totalDurationMinutes);
                    if (newEvent.employeeId && providerProfile?.team && selectedService) {
                      const member = providerProfile.team.find((t) => t.id === newEvent.employeeId);
                      if (member) {
                        const day = new Date(
                          newEvent.start.getFullYear(),
                          newEvent.start.getMonth(),
                          newEvent.start.getDate()
                        );
                        const dates = buildManualBookingSlotDates({
                          day,
                          member: toTeamMemberForBooking(member),
                          slotDurationMinutes: totalDurationMinutes,
                          bufferMinutes: providerProfile.bufferTimeMinutes ?? 0,
                          events: events.map((e) => ({
                            start: e.start,
                            end: e.end,
                            employeeId: e.employeeId,
                            bookingStatus: e.bookingStatus,
                          })),
                          employeeId: newEvent.employeeId,
                        });
                        if (dates.length > 0) {
                          const cur = getTimeString(newEvent.start);
                          const still = dates.some((d) => getTimeString(d) === cur);
                          nextStart = still ? newEvent.start : dates[0]!;
                          nextEnd = addMinutes(nextStart, totalDurationMinutes);
                        }
                      }
                    }
                    setNewEvent({
                      ...newEvent,
                      numberOfPeople: newNumberOfPeople,
                      start: nextStart,
                      end: nextEnd,
                    });
                  }
                }}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 8,
                  backgroundColor: newEvent.numberOfPeople > 1 ? '#9884b4' : '#e9ecef',
                  justifyContent: 'center',
                  alignItems: 'center',
                }}
                disabled={newEvent.numberOfPeople <= 1}
                activeOpacity={0.7}
              >
                <Ionicons 
                  name="remove" 
                  size={20} 
                  color={newEvent.numberOfPeople > 1 ? '#fff' : '#999'} 
                />
              </TouchableOpacity>
              <View style={{
                flex: 1,
                paddingVertical: 12,
                paddingHorizontal: 16,
                borderRadius: 8,
                backgroundColor: '#ffffff',
                borderWidth: 1,
                borderColor: '#e9ecef',
                alignItems: 'center',
              }}>
                <Text style={{
                  fontSize: 18,
                  fontFamily: 'NotoNaskhArabic_600SemiBold',
                  color: '#333',
                }}>
                  {newEvent.numberOfPeople}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  const newNumberOfPeople = newEvent.numberOfPeople + 1;
                  const selectedService = newEvent.type ? providerServices.find(s => s.id === newEvent.type) : null;
                  const baseDurationMinutes = selectedService?.durationMinutes || 60;
                  const totalDurationMinutes = baseDurationMinutes * newNumberOfPeople;
                  let nextStart = newEvent.start;
                  let nextEnd = addMinutes(newEvent.start, totalDurationMinutes);
                  if (newEvent.employeeId && providerProfile?.team && selectedService) {
                    const member = providerProfile.team.find((t) => t.id === newEvent.employeeId);
                    if (member) {
                      const day = new Date(
                        newEvent.start.getFullYear(),
                        newEvent.start.getMonth(),
                        newEvent.start.getDate()
                      );
                      const dates = buildManualBookingSlotDates({
                        day,
                        member: toTeamMemberForBooking(member),
                        slotDurationMinutes: totalDurationMinutes,
                        bufferMinutes: providerProfile.bufferTimeMinutes ?? 0,
                        events: events.map((e) => ({
                          start: e.start,
                          end: e.end,
                          employeeId: e.employeeId,
                          bookingStatus: e.bookingStatus,
                        })),
                        employeeId: newEvent.employeeId,
                      });
                      if (dates.length > 0) {
                        const cur = getTimeString(newEvent.start);
                        const still = dates.some((d) => getTimeString(d) === cur);
                        nextStart = still ? newEvent.start : dates[0]!;
                        nextEnd = addMinutes(nextStart, totalDurationMinutes);
                      }
                    }
                  }
                  setNewEvent({
                    ...newEvent,
                    numberOfPeople: newNumberOfPeople,
                    start: nextStart,
                    end: nextEnd,
                  });
                }}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 8,
                  backgroundColor: '#9884b4',
                  justifyContent: 'center',
                  alignItems: 'center',
                }}
                activeOpacity={0.7}
              >
                <Ionicons name="add" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
              </>
            )}
            <Text style={styles.label}>ملاحظات</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="ملاحظات (اختياري)"
              value={newEvent.notes}
              onChangeText={(text) => setNewEvent({ ...newEvent, notes: text })}
              multiline
              numberOfLines={3}
            />
            </ScrollView>
            <View style={styles.modalFooter}>
              <Button mode="outlined" onPress={() => setModalVisible(false)} style={styles.modalButton}>إلغاء</Button>
              <Button mode="contained" onPress={handleAddEvent} style={[styles.modalButton, styles.addButton]} buttonColor="#9884b4">إضافة</Button>
            </View>
        </View>
      </GlassModal>

      {/* Client Picker Modal */}
      <GlassModal
        visible={clientPickerOpen}
        onClose={() => {
          setClientPickerOpen(false);
          if (shouldReopenAddModal) {
            setTimeout(() => {
              setModalVisible(true);
              setShouldReopenAddModal(false);
            }, 120);
          }
        }}
        style={{ width: '90%', maxWidth: 500, maxHeight: '80%' }}
      >
        <View style={styles.glassModalContent}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <Text style={styles.modalTitle}>اختيار العميل</Text>
          <TouchableOpacity onPress={() => {
            setClientPickerOpen(false);
            if (shouldReopenAddModal) {
              setTimeout(() => {
                setModalVisible(true);
                setShouldReopenAddModal(false);
              }, 120);
            }
          }} style={{ padding: 4 }}>
            <Ionicons name="close" size={24} color="#666" />
          </TouchableOpacity>
        </View>
        <ClientPickerList 
          stylistId={providerProfile?.id ?? user?.stylistId ?? user?.id ?? null}
          onSelect={async (id, name) => {
            try {
              const c = await clientsFirebaseApi.getClient(id);
              if (!c) {
                Alert.alert('خطأ', 'تعذر تحميل بيانات العميل');
                return;
              }
              setSelectedClient(c);
              // Update newEvent with clientId and clientName so isTimeAvailable can check it
              setNewEvent((ne) => ({ ...ne, clientId: c.id, clientName: c.name }));
              setClientPickerOpen(false);
              if (shouldReopenAddModal) {
                setTimeout(() => {
                  setModalVisible(true);
                  setShouldReopenAddModal(false);
                }, 120);
              }
            } catch {
              setClientPickerOpen(false);
              if (shouldReopenAddModal) {
                setTimeout(() => {
                  setModalVisible(true);
                  setShouldReopenAddModal(false);
                }, 120);
              }
            }
          }} 
        />
        </View>
      </GlassModal>
      
      {/* Empty Cell Popup - Smart Popover */}
      <Popover
        visible={popVisible}
        anchor={popAnchor}
        onRequestClose={handleCloseEmptyCellPopup}
        width={280}
        maxHeight={200}
      >
        {/* Header with time and X button */}
        <View style={styles.emptyCellPopupHeader}>
          <Text style={styles.emptyCellPopupTime}>
            {selectedEmptyCell?.date ? getTimeString(selectedEmptyCell.date) : ''}
          </Text>
          <TouchableOpacity onPress={handleCloseEmptyCellPopup} style={styles.emptyCellPopupCloseButton}>
            <Ionicons name="close" size={20} color="#666" />
          </TouchableOpacity>
        </View>
        
        {/* Action buttons */}
        <View style={styles.emptyCellPopupActions}>
          <TouchableOpacity 
            style={[styles.emptyCellPopupButton, styles.addAppointmentButton]}
            onPress={handleAddAppointmentFromPopup}
          >
            <Ionicons name="add-circle" size={20} color="#fff" />
            <Text style={styles.emptyCellPopupButtonText}>إضافة موعد</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.emptyCellPopupButton, styles.highlightButton]}
            onPress={handleHighlightFromPopup}
          >
            <Ionicons name="color-palette" size={20} color="#666" />
            <Text style={[styles.emptyCellPopupButtonText, styles.highlightButtonText]}>تظليل</Text>
          </TouchableOpacity>
        </View>
      </Popover>
      
      {/* Date Picker Dropdown */}
      {showDatePicker && (
        <TouchableWithoutFeedback onPress={() => setShowDatePicker(false)}>
          <View style={styles.dropdownOverlay}>
          <View style={styles.calendarDropdown}>
            {/* Month/Year Header */}
            <View style={styles.calendarDropdownHeader}>
              <TouchableOpacity onPress={() => {
                if (calendarType === 'gregorian') {
                  const newDate = new Date(selectedDate);
                  newDate.setMonth(newDate.getMonth() - 1);
                  setSelectedDate(newDate);
                } else {
                  // Hijri month navigation
                  const currentHijri = gregorianToHijri(selectedDate);
                  let newHijriMonth = currentHijri.month - 1;
                  let newHijriYear = currentHijri.year;
                  
                  if (newHijriMonth < 1) {
                    newHijriMonth = 12;
                    newHijriYear -= 1;
                  }
                  
                  // Convert back to Gregorian date
                  const newGregorianDate = moment().iYear(newHijriYear).iMonth(newHijriMonth - 1).iDate(1).toDate();
                  setSelectedDate(newGregorianDate);
                }
              }}>
                <Ionicons name="chevron-back" size={14} color={DesignSystem.colors.calendarSecondary} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.calendarDropdownTitle}>
                <Text style={styles.calendarDropdownTitleText}>
                  {calendarType === 'gregorian' 
                    ? `${getWesternMonthName(selectedDate)} ${selectedDate.getFullYear()}`
                    : `${getHijriMonthName(selectedDate)} ${gregorianToHijri(selectedDate).year}`
                  }
                </Text>
                <Ionicons name="chevron-down" size={10} color="#666" style={styles.calendarDropdownArrow} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => {
                if (calendarType === 'gregorian') {
                  const newDate = new Date(selectedDate);
                  newDate.setMonth(newDate.getMonth() + 1);
                  setSelectedDate(newDate);
                } else {
                  // Hijri month navigation
                  const currentHijri = gregorianToHijri(selectedDate);
                  let newHijriMonth = currentHijri.month + 1;
                  let newHijriYear = currentHijri.year;
                  
                  if (newHijriMonth > 12) {
                    newHijriMonth = 1;
                    newHijriYear += 1;
                  }
                  
                  // Convert back to Gregorian date
                  const newGregorianDate = moment().iYear(newHijriYear).iMonth(newHijriMonth - 1).iDate(1).toDate();
                  setSelectedDate(newGregorianDate);
                }
              }}>
                <Ionicons name="chevron-forward" size={14} color={DesignSystem.colors.calendarSecondary} />
              </TouchableOpacity>
            </View>
            
            {/* Days of Week */}
            <View style={styles.calendarDropdownDays}>
              {['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'].map((day, index) => (
                <View key={index} style={styles.calendarDropdownDayHeader}>
                  <Text style={styles.calendarDropdownDayText}>{day}</Text>
                </View>
              ))}
            </View>
            
            {/* Calendar Grid */}
            <View style={styles.calendarDropdownGrid}>
              {(() => {
                if (calendarType === 'gregorian') {
                  // Gregorian calendar grid
                  const currentDate = new Date(selectedDate);
                  const firstDay = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
                  const lastDay = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);
                  const startDate = new Date(firstDay);
                  startDate.setDate(startDate.getDate() - firstDay.getDay());
                  
                  const days = [];
                  for (let i = 0; i < 42; i++) {
                    const date = new Date(startDate);
                    date.setDate(startDate.getDate() + i);
                    days.push(date);
                  }
                  
                  return days.map((date, index) => {
                    const isCurrentMonth = date.getMonth() === currentDate.getMonth();
                    const isSelected = date.getDate() === selectedDate.getDate() && 
                                     date.getMonth() === selectedDate.getMonth() && 
                                     date.getFullYear() === selectedDate.getFullYear();
                    
                    return (
                      <TouchableOpacity
                        key={index}
                        style={[
                          styles.calendarDropdownDay,
                          isSelected && styles.calendarDropdownDaySelected,
                          !isCurrentMonth && styles.calendarDropdownDayOther
                        ]}
                        onPress={() => {
                          setSelectedDate(date);
                          setShowDatePicker(false);
                        }}
                      >
                        <Text style={[
                          styles.calendarDropdownDayNumber,
                          isSelected && styles.calendarDropdownDayNumberSelected,
                          !isCurrentMonth && styles.calendarDropdownDayNumberOther
                        ]}>
                          {date.getDate().toString()}
                        </Text>
                      </TouchableOpacity>
                    );
                  });
                } else {
                  // Hijri calendar grid
                  const currentHijri = gregorianToHijri(selectedDate);
                  const hijriMonthLength = getHijriMonthLength(currentHijri.year, currentHijri.month);
                  
                  // Get the first day of the Hijri month as a Gregorian date
                  const firstHijriDay = moment().iYear(currentHijri.year).iMonth(currentHijri.month - 1).iDate(1).toDate();
                  const firstDayOfWeek = firstHijriDay.getDay();
                  
                  const days = [];
                  
                  // Add empty days before the first day of the month
                  for (let i = 0; i < firstDayOfWeek; i++) {
                    days.push(null);
                  }
                  
                  // Add all days of the Hijri month
                  for (let day = 1; day <= hijriMonthLength; day++) {
                    const hijriMoment = moment().iYear(currentHijri.year).iMonth(currentHijri.month - 1).iDate(day);
                    days.push(hijriMoment.toDate());
                  }
                  
                  // Fill remaining slots to complete 6 weeks (42 days total)
                  while (days.length < 42) {
                    days.push(null);
                  }
                  
                  return days.map((date, index) => {
                    if (!date) {
                      return (
                        <View key={index} style={[styles.calendarDropdownDay, styles.calendarDropdownDayOther]}>
                          <Text style={styles.calendarDropdownDayNumberOther}></Text>
                        </View>
                      );
                    }
                    
                    const dateHijri = gregorianToHijri(date);
                    const isCurrentMonth = dateHijri.month === currentHijri.month;
                    const isSelected = dateHijri.day === currentHijri.day && 
                                     dateHijri.month === currentHijri.month && 
                                     dateHijri.year === currentHijri.year;
                    
                    return (
                      <TouchableOpacity
                        key={index}
                        style={[
                          styles.calendarDropdownDay,
                          isSelected && styles.calendarDropdownDaySelected,
                          !isCurrentMonth && styles.calendarDropdownDayOther
                        ]}
                        onPress={() => {
                          setSelectedDate(date);
                          setShowDatePicker(false);
                        }}
                      >
                        <Text style={[
                          styles.calendarDropdownDayNumber,
                          isSelected && styles.calendarDropdownDayNumberSelected,
                          !isCurrentMonth && styles.calendarDropdownDayNumberOther
                        ]}>
                          {dateHijri.day.toString()}
                        </Text>
                      </TouchableOpacity>
                    );
                  });
                }
              })()}
            </View>
          </View>
        </View>
      </TouchableWithoutFeedback>
      )}

      {/* Booking Status Modal */}
      <StatusModal
        visible={statusModalVisible}
        event={selectedEventForStatus}
        onClose={() => setStatusModalVisible(false)}
        formatEventDate={formatEventDate}
        formatTimeRange={formatTimeRange}
      />
      
      {/* Color Picker Modal */}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DesignSystem.colors.calendarChrome,
  },
  header: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: DesignSystem.colors.calendarChrome,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: DesignSystem.colors.calendarHairline,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: '#333',
    fontFamily: 'NotoNaskhArabic_700Bold',
  },
  headerControls: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    flexShrink: 1,
    gap: 8,
  },
  calendarTypeButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: DesignSystem.colors.calendarChrome,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: DesignSystem.colors.calendarHairline,
    minWidth: 72,
  },
  calendarTypeButtonText: {
    fontSize: 13,
    fontWeight: '500',
    color: DesignSystem.colors.calendarSecondary,
    fontFamily: 'NotoNaskhArabic_500Medium',
  },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: '#f1f3f4',
    borderRadius: 8,
    overflow: 'hidden',
  },
  modeBtn: {
    paddingVertical: 6,
    paddingHorizontal: 16,
  },
  modeBtnActive: {
    backgroundColor: '#9884b4',
  },
  modeBtnText: {
    color: '#888',
    fontWeight: '500',
    fontSize: 16,
    fontFamily: 'NotoNaskhArabic_400Regular',
  },
  modeBtnTextActive: {
    color: '#fff',
    fontFamily: 'NotoNaskhArabic_500Medium',
  },
  viewDropdownContainer: {
    position: 'relative',
    zIndex: 10000, // أعلى من stickyDateHeader (zIndex: 10)
  },
  viewDropdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    backgroundColor: DesignSystem.colors.calendarChrome,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    minWidth: 88,
    borderWidth: 1,
    borderColor: DesignSystem.colors.calendarHairline,
  },
  viewDropdownButtonText: {
    fontSize: 13,
    fontWeight: '500',
    color: DesignSystem.colors.calendarTitle,
    fontFamily: 'NotoNaskhArabic_500Medium',
  },
  viewDropdownModalBackdrop: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  viewDropdownMenu: {
    backgroundColor: DesignSystem.colors.calendarChrome,
    borderWidth: 1,
    borderColor: DesignSystem.colors.calendarHairline,
    borderRadius: 8,
    ...DesignSystem.shadows.md,
    minWidth: 100,
    overflow: 'hidden',
  },
  viewDropdownItem: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: DesignSystem.colors.calendarHairline,
    backgroundColor: DesignSystem.colors.calendarChrome,
  },
  viewDropdownItemActive: {
    backgroundColor: '#f1f3f4',
  },
  viewDropdownItemText: {
    fontSize: 15,
    fontWeight: '400',
    color: DesignSystem.colors.calendarTitle,
    fontFamily: 'NotoNaskhArabic_400Regular',
  },
  viewDropdownItemTextActive: {
    color: DesignSystem.colors.primary,
    fontWeight: '600',
    fontFamily: 'NotoNaskhArabic_600SemiBold',
  },
  dayViewWrapper: {
    flex: 1,
    backgroundColor: DesignSystem.colors.calendarChrome,
  },
  dateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: DesignSystem.colors.calendarChrome,
    borderBottomWidth: 1,
    borderBottomColor: DesignSystem.colors.calendarHairline,
  },
  dateNavButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  dateDisplay: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: 'transparent',
    minWidth: 0,
  },
  dateText: {
    fontSize: 16,
    fontWeight: '500',
    color: DesignSystem.colors.calendarTitle,
    textAlign: 'center',
    fontFamily: 'NotoNaskhArabic_500Medium',
  },
  dateArrow: {
    marginLeft: 4,
  },
  todayButton: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginStart: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  todayButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: DesignSystem.colors.primary,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
  },
  modeToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexWrap: 'nowrap',
    backgroundColor: 'rgba(95, 99, 104, 0.08)',
    borderRadius: 14,
    padding: 3,
    gap: 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(60, 64, 67, 0.08)',
  },
  modeToggleSegment: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 38,
    paddingVertical: 7,
    borderRadius: 11,
    minHeight: 36,
    overflow: 'hidden',
  },
  modeToggleSegmentActive: {
    backgroundColor: DesignSystem.colors.calendarChrome,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(60, 64, 67, 0.1)',
  },
  modeToggleSegmentPressed: {
    opacity: 0.88,
  },
  headerIcon: {
    width: 40,
    height: 40,
    marginEnd: 4,
    borderRadius: 20,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  loadingText: {
    fontSize: 18,
    fontFamily: 'NotoNaskhArabic_400Regular',
    color: '#666',
  },
  calendarTypeToggle: {
    flexDirection: 'row',
    backgroundColor: '#f1f3f4',
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 16,
  },
  calendarTypeBtn: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  calendarTypeBtnActive: {
    backgroundColor: '#9884b4',
  },
  calendarTypeBtnText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#666',
  },
  calendarTypeBtnTextActive: {
    color: '#fff',
    fontWeight: '600',
  },
  datePickerContainer: {
    marginBottom: 16,
    padding: 16,
    backgroundColor: '#ffffff',
    borderRadius: 8,
  },
  datePickerLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  datePickerValue: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  quickDateButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  quickDateBtn: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#9884b4',
    borderRadius: 8,
    marginHorizontal: 4,
    alignItems: 'center',
  },
  quickDateBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  dropdownOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    zIndex: 999,
  },
  calendarDropdown: {
    position: 'absolute',
    top: 200,
    left: 50,
    right: 50,
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 6,
    zIndex: 1000,
    maxWidth: 280,
    alignSelf: 'center',
  },
  calendarDropdownHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  calendarDropdownTitle: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  calendarDropdownTitleText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginRight: 6,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
  },
  calendarDropdownArrow: {
    marginLeft: 4,
  },
  calendarDropdownDays: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  calendarDropdownDayHeader: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
  },
  calendarDropdownDayText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#666',
    fontFamily: 'NotoNaskhArabic_600SemiBold',
  },
  calendarDropdownGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarDropdownDay: {
    width: '14.28%',
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    margin: 1,
  },
  calendarDropdownDaySelected: {
    backgroundColor: '#2196f3',
  },
  calendarDropdownDayOther: {
    opacity: 0.3,
  },
  calendarDropdownDayNumber: {
    fontSize: 11,
    color: '#333',
    fontFamily: 'NotoNaskhArabic_400Regular',
  },
  calendarDropdownDayNumberSelected: {
    color: '#fff',
    fontWeight: '600',
  },
  calendarDropdownDayNumberOther: {
    color: '#999',
  },
  stickyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: DesignSystem.colors.calendarChrome,
    borderBottomWidth: 1,
    borderBottomColor: DesignSystem.colors.calendarHairline,
  },
  scrollableDayRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  dayViewContainer: {
    flexDirection: 'row',
    minWidth: Dimensions.get('window').width,
    zIndex: 5,
    overflow: 'visible', // السماح للأحداث بالامتداد خارج الحاوية
  },
  timeColumn: {
    width: 60,
    backgroundColor: DesignSystem.colors.calendarChrome,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: DesignSystem.colors.calendarHairline,
  },
  timeHeader: {
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 60,
    maxHeight: 60,
    flex: 1,
    alignSelf: 'stretch',
    backgroundColor: DesignSystem.colors.calendarChrome,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: DesignSystem.colors.calendarHairline,
  },
  timeSlot: {
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 0,
    marginBottom: 0,
    marginHorizontal: 0,
    paddingTop: 0,
    minHeight: 60,
    maxHeight: 60,
    flex: 0,
    backgroundColor: DesignSystem.colors.calendarChrome,
    borderRadius: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: DesignSystem.colors.calendarHairline,
  },
  timeText: {
    fontSize: 11,
    color: DesignSystem.colors.calendarSecondary,
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontWeight: '400',
    writingDirection: 'rtl',
    textAlign: 'center',
  },
  employeeColumn: {
    backgroundColor: DesignSystem.colors.calendarChrome,
    overflow: 'visible',
    position: 'relative',
  },
  employeeHeader: {
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
    minHeight: 60,
    maxHeight: 60,
    backgroundColor: DesignSystem.colors.calendarChrome,
    borderRadius: 0,
    marginHorizontal: 0,
    marginVertical: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: DesignSystem.colors.calendarHairline,
  },
  employeeTextContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 2,
  },
  employeeName: {
    fontSize: 13,
    fontWeight: '500',
    color: DesignSystem.colors.calendarTitle,
    textAlign: 'center',
    writingDirection: 'rtl',
    fontFamily: 'NotoNaskhArabic_500Medium',
  },
  employeeInitials: {
    fontSize: 10,
    color: DesignSystem.colors.calendarSecondary,
    fontWeight: 'bold',
    fontFamily: 'NotoNaskhArabic_700Bold',
  },
  employeeTimeSlot: {
    height: 60,
    position: 'relative',
    marginHorizontal: 0,
    marginVertical: 0,
    borderRadius: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: DesignSystem.colors.calendarHairline,
    overflow: 'visible',
    backgroundColor: DesignSystem.colors.calendarChrome,
  },
  employeeTimeSlotActive: {
    // الخانة التي تحتوي الموعد الجاري سحبه تكون فوق باقي الخانات
    zIndex: 200,
  },
  employeeTimeSlotDisabled: {
    marginTop: 0,
    marginBottom: 0,
    paddingTop: 0,
    minHeight: 60,
    maxHeight: 60,
    flex: 0,
    backgroundColor: DesignSystem.colors.calendarNonWorkingSlot,
    borderRadius: 0,
    opacity: 1,
  },
  eventTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: DesignSystem.colors.calendarTitle,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    textShadowColor: 'transparent',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 0,
  },
  eventTime: {
    fontSize: 11,
    fontWeight: '500',
    color: DesignSystem.colors.calendarSecondary,
    opacity: 1,
    fontFamily: 'NotoNaskhArabic_500Medium',
    textShadowColor: 'transparent',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 0,
  },
  glassModalContent: {
    width: '100%',
    flexShrink: 1,
  },
  addAppointmentFormScroll: {
    flexGrow: 0,
    maxHeight: ADD_APPOINTMENT_FORM_SCROLL_MAX,
  },
  addAppointmentFormScrollContent: {
    paddingBottom: 8,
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
    width: '90%',
    padding: 20,
    maxHeight: '90%',
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: DesignSystem.colors.textPrimary,
    marginBottom: 20,
    fontFamily: 'NotoNaskhArabic_700Bold',
    letterSpacing: 0.5,
  },
  input: {
    borderWidth: 1,
    borderColor: 'rgba(152, 132, 180, 0.3)',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    fontSize: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.6)',
    fontFamily: 'NotoNaskhArabic_400Regular',
    // تأثير زجاجي خفيف
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  label: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
    fontFamily: 'NotoNaskhArabic_500Medium',
  },
  typeRow: {
    flexDirection: 'row',
    marginBottom: 12,
    justifyContent: 'flex-end',
  },
  typeBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#eee',
    marginLeft: 8,
  },
  textArea: {
    height: 60,
    textAlignVertical: 'top',
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    flexShrink: 0,
  },
  modalButton: {
    flex: 1,
    marginHorizontal: 4,
  },
  addButton: {
    backgroundColor: '#9884b4',
    borderRadius: 20,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timeInput: {
    borderWidth: 1,
    borderColor: 'rgba(152, 132, 180, 0.5)',
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    backgroundColor: '#fff',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  timeInputActive: {
    borderColor: '#9884b4',
    borderWidth: 2,
    shadowColor: '#9884b4',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  timeInputConnected: {
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderBottomWidth: 0,
  },
  timeInputText: {
    fontSize: 16,
    color: '#333',
    fontFamily: 'NotoNaskhArabic_400Regular',
    flex: 1,
    textAlign: 'right',
  },
  timeInputIconDivider: {
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(152, 132, 180, 0.2)',
    paddingLeft: 10,
    marginLeft: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  serviceTypeOptionBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: 'rgba(152, 132, 180, 0.3)',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  serviceTypeOptionBtnActive: {
    backgroundColor: 'rgba(152, 132, 180, 0.14)',
    borderColor: '#9884b4',
  },
  serviceTypeOptionText: {
    fontSize: 14,
    color: '#555',
    fontFamily: 'NotoNaskhArabic_500Medium',
  },
  serviceTypeOptionTextActive: {
    color: '#6f53a0',
    fontFamily: 'NotoNaskhArabic_600SemiBold',
  },
  dropdownContainer: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    zIndex: 1000,
    marginTop: 4,
  },
  dropdownBackdrop: {
    position: 'absolute',
    top: -1000,
    left: -1000,
    right: -1000,
    bottom: -1000,
    backgroundColor: 'transparent',
  },
  dropdownMenuRoot: {
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingTop: 8,
    paddingBottom: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 8,
    borderWidth: 1,
    borderColor: 'rgba(152, 132, 180, 0.2)',
  },
  dropdownMenuConnected: {
    marginTop: 0,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderTopWidth: 0,
    borderWidth: 1,
    borderColor: 'rgba(152, 132, 180, 0.2)',
  },
  dropdownItem: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    marginHorizontal: 4,
    marginVertical: 2,
  },
  dropdownItemSelected: {
    backgroundColor: 'rgba(152, 132, 180, 0.15)',
  },
  dropdownItemText: {
    fontSize: 15,
    color: '#333',
    fontFamily: 'NotoNaskhArabic_400Regular',
  },
  dropdownItemTextSelected: {
    fontSize: 15,
    color: '#9884b4',
    fontWeight: '600',
    fontFamily: 'NotoNaskhArabic_600SemiBold',
  },
  // Month view styles
  monthViewContainer: {
    flex: 1,
    backgroundColor: DesignSystem.colors.calendarChrome,
    paddingHorizontal: 8,
    paddingTop: 8,
    paddingBottom: 12,
  },
  monthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingHorizontal: 4,
    paddingVertical: 8,
    backgroundColor: DesignSystem.colors.calendarChrome,
    borderBottomWidth: 1,
    borderBottomColor: DesignSystem.colors.calendarHairline,
  },
  monthNavButton: {
    padding: 10,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    minWidth: 40,
    alignItems: 'center',
  },
  monthNavButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    fontFamily: 'NotoNaskhArabic_700Bold',
  },
  monthTodayButton: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 15,
    backgroundColor: '#9884b4',
  },
  monthTodayButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    fontFamily: 'NotoNaskhArabic_600SemiBold',
  },
  monthTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
    color: DesignSystem.colors.calendarTitle,
    textAlign: 'center',
    fontFamily: 'NotoNaskhArabic_600SemiBold',
  },
  monthDayNames: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  monthDayName: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  monthDayNameText: {
    fontSize: 12,
    fontWeight: '500',
    color: DesignSystem.colors.calendarSecondary,
    textAlign: 'center',
    fontFamily: 'NotoNaskhArabic_500Medium',
  },
  monthGrid: {
    flexDirection: 'column',
  },
  monthWeek: {
    flexDirection: 'row',
  },
  monthDay: {
    height: 84,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: DesignSystem.colors.calendarHairline,
    padding: 4,
    justifyContent: 'flex-start',
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative',
    flexDirection: 'column',
    backgroundColor: DesignSystem.colors.calendarChrome,
  },
  monthDayOther: {
    backgroundColor: '#ffffff',
  },
  monthDaySelected: {
    backgroundColor: DesignSystem.colors.calendarEventFill,
  },
  monthDayToday: {
    backgroundColor: DesignSystem.colors.primaryLighter,
    borderColor: DesignSystem.colors.primary,
  },
  monthDayNumber: {
    fontSize: 15,
    fontWeight: '600',
    color: DesignSystem.colors.calendarTitle,
    marginBottom: 4,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
  },
  monthDayNumberOther: {
    color: DesignSystem.colors.calendarSecondary,
    opacity: 0.55,
    fontFamily: 'NotoNaskhArabic_500Medium',
  },
  monthDayNumberToday: {
    color: DesignSystem.colors.primary,
    fontWeight: '700',
    fontFamily: 'NotoNaskhArabic_700Bold',
  },
  monthDayNumberSelected: {
    color: DesignSystem.colors.primary,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
  },
  monthEvent: {
    paddingHorizontal: 4,
    paddingVertical: 3,
    borderRadius: 4,
    marginVertical: 2,
    width: '100%',
    backgroundColor: DesignSystem.colors.calendarEventFill,
    borderLeftWidth: 3,
    borderLeftColor: DesignSystem.colors.primary,
  },
  monthEventText: {
    fontSize: 10,
    color: DesignSystem.colors.calendarTitle,
    textAlign: 'center',
    fontFamily: 'NotoNaskhArabic_500Medium',
  },
  monthMoreEvents: {
    fontSize: 10,
    color: DesignSystem.colors.calendarSecondary,
    textAlign: 'center',
    marginTop: 2,
    fontFamily: 'NotoNaskhArabic_400Regular',
  },
  fabHost: {
    ...StyleSheet.absoluteFillObject,
    direction: 'ltr',
    pointerEvents: 'box-none',
    zIndex: 999,
  },
  fab: {
    position: 'absolute' as const,
    bottom: 20,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: DesignSystem.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
    ...DesignSystem.shadows.md,
  },
  colorPickerModal: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    width: '90%',
    maxWidth: 350,
    maxHeight: '80%',
  },
  colorWheelContainer: {
    height: 300,
    marginVertical: 16,
  },
  colorWheelWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  colorWheel: {
    width: 200,
    height: 200,
    borderRadius: 100,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  colorWheelCenter: {
    position: 'absolute',
    top: 70,
    left: 70,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ddd',
    justifyContent: 'center',
    alignItems: 'center',
  },
  colorWheelCenterText: {
    fontSize: 12,
    color: '#333',
    fontWeight: '600',
  },
  colorWheelSegment: {
    width: 50,
    height: 50,
    borderRadius: 25,
    margin: 3,
    borderWidth: 2,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },

  colorPickerButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  colorPickerButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
    marginHorizontal: 8,
    alignItems: 'center',
  },
  colorPickerButtonConfirm: {
    backgroundColor: '#9884b4',
  },
  colorPickerButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  colorPickerButtonTextConfirm: {
    color: '#fff',
  },
  stickyDateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 10,
    backgroundColor: DesignSystem.colors.calendarChrome,
    borderBottomWidth: 1,
    borderBottomColor: DesignSystem.colors.calendarHairline,
    zIndex: 10,
  },
  stickyEmployeeHeaders: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'transparent',
  },
  stickyEmployeeHeader: {
    width: '33%',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 12,
    // إزالة جميع الحدود
  },
  stickyEmployeeHeaderSpacer: {
    height: 60,
  },
  stickyTimeHeader: {
    width: 60,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: DesignSystem.colors.calendarHairline,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollableContent: {
    flex: 1,
  },
  employeeHeaderSpacer: {
    height: 0,
    minHeight: 0,
    maxHeight: 0,
    flex: 0,
  },
  timeHeaderSpacer: {
    height: 0,
    minHeight: 0,
    maxHeight: 0,
    flex: 0,
  },
  horizontalWeekContainer: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: DesignSystem.colors.calendarChrome,
    borderBottomWidth: 1,
    borderBottomColor: DesignSystem.colors.calendarHairline,
  },
  weekDaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    marginBottom: 8,
  },
  weekDayColumn: {
    flex: 1,
    alignItems: 'center',
  },
  weekDayName: {
    fontSize: 11,
    fontWeight: '500',
    color: DesignSystem.colors.calendarSecondary,
    textAlign: 'center',
    fontFamily: 'NotoNaskhArabic_500Medium',
  },
  weekDayNameToday: {
    color: DesignSystem.colors.primary,
    fontWeight: '600',
  },
  weekDatesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
  },
  weekDateColumn: {
    flex: 1,
    alignItems: 'center',
  },
  weekDateCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  weekDateCircleToday: {
    backgroundColor: DesignSystem.colors.calendarChrome,
    borderWidth: 2,
    borderColor: DesignSystem.colors.primary,
  },
  weekDateCircleSelected: {
    backgroundColor: DesignSystem.colors.primary,
    borderColor: DesignSystem.colors.primary,
  },
  weekDateNumber: {
    fontSize: 14,
    fontWeight: '500',
    color: DesignSystem.colors.calendarTitle,
    fontFamily: 'NotoNaskhArabic_500Medium',
  },
  weekDateNumberToday: {
    color: DesignSystem.colors.primary,
    fontWeight: '600',
  },
  weekDateNumberSelected: {
    color: '#fff',
    fontWeight: 'bold',
  },
  taskStatusContainer: {
    alignItems: 'center',
    marginTop: 4,
  },
  taskStatusBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  taskStatusText: {
    fontSize: 10,
    color: '#666',
    fontFamily: 'NotoNaskhArabic_400Regular',
    marginLeft: 4,
  },
  weekEventsContainer: {
    flex: 1,
    paddingHorizontal: 16,
  },
  weekEventsScroll: {
    flex: 1,
  },
  weekEventItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#fff',
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  weekEventColor: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 12,
  },
  weekEventContent: {
    flex: 1,
  },
  weekEventTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
  },
  weekEventTime: {
    fontSize: 12,
    color: '#666',
    fontFamily: 'NotoNaskhArabic_400Regular',
  },
  currentTimeLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: DesignSystem.colors.calendarNow,
    zIndex: 10,
  },
  currentTimeLineDot: {
    position: 'absolute',
    right: 0,
    top: -3,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: DesignSystem.colors.calendarNow,
  },
  // Search styles
  searchHeader: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: DesignSystem.colors.calendarChrome,
    borderBottomWidth: 1,
    borderBottomColor: DesignSystem.colors.calendarHairline,
    flexDirection: 'row',
    alignItems: 'center',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },
  // Google-style search bar styles
  googleSearchContainer: {
    flex: 1,
    height: 48,
    backgroundColor: '#f1f3f4',
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 0,
    marginRight: 12,
  },
  dropdownIcon: {
    marginRight: 8,
    padding: 8,
    borderRadius: 20,
    ...DesignSystem.surfaces.iconButton,
  },
  googleSearchInput: {
    flex: 1,
    fontSize: 16,
    color: DesignSystem.colors.calendarTitle,
    fontFamily: 'NotoNaskhArabic_400Regular',
    paddingHorizontal: 8,
  },
  clearButton: {
    padding: 8,
    marginRight: 4,
    borderRadius: 20,
    ...DesignSystem.surfaces.iconButton,
  },
  searchIconButton: {
    padding: 8,
    borderRadius: 20,
    ...DesignSystem.surfaces.iconButton,
  },
  googleSearchResults: {
    position: 'absolute',
    top: 72, // Below the search bar
    left: 16,
    right: 88, // Account for the cancel button width (16 + 72)
    backgroundColor: '#ffffff',
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    maxHeight: 300,
    zIndex: 1000,
  },
  googleSearchResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    paddingHorizontal: 16,
  },
  searchResultAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  searchResultContent: {
    flex: 1,
  },
  searchResultTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    marginBottom: 2,
  },
  searchResultSubtitle: {
    fontSize: 14,
    color: '#666',
    fontFamily: 'NotoNaskhArabic_400Regular',
  },
  googleSearchResultsList: {
    flex: 1,
  },
  // Appointments List Styles
  appointmentsListContainer: {
    backgroundColor: DesignSystem.colors.calendarChrome,
    flex: 1,
  },
  appointmentsListHeader: {
    padding: 16,
    backgroundColor: DesignSystem.colors.calendarChrome,
    borderBottomWidth: 1,
    borderBottomColor: DesignSystem.colors.calendarHairline,
  },
  appointmentsListTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: DesignSystem.colors.calendarTitle,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    marginBottom: 4,
  },
  appointmentsListSubtitle: {
    fontSize: 14,
    color: DesignSystem.colors.calendarSecondary,
    fontFamily: 'NotoNaskhArabic_400Regular',
  },
  appointmentsList: {
    flex: 1,
  },
  appointmentItem: {
    backgroundColor: DesignSystem.colors.background, // توحيد الخلفية
    padding: 16,
    marginVertical: 4,
    marginHorizontal: 8,
    borderRadius: 12,
    ...DesignSystem.surfaces.appointmentCard,
  },
  appointmentCardContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  appointmentCardLeft: {
    flex: 1,
    gap: 8,
  },
  appointmentCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  appointmentTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#241b49',
    flex: 1,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
  },
  appointmentServiceName: {
    fontSize: 14,
    color: '#666',
    fontFamily: 'NotoNaskhArabic_400Regular',
    marginTop: 4,
  },
  appointmentInfoSection: {
    gap: 6,
    marginTop: 8,
  },
  appointmentInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  appointmentInfoText: {
    fontSize: 14,
    color: '#666',
    fontFamily: 'NotoNaskhArabic_400Regular',
  },
  appointmentCardActions: {
    flexDirection: 'column',
    gap: 8,
    alignItems: 'center',
  },
  appointmentActionButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(152, 132, 180, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(152, 132, 180, 0.3)',
    minWidth: 60,
  },
  appointmentActionButtonText: {
    fontSize: 11,
    color: '#9884b4',
    fontFamily: 'NotoNaskhArabic_500Medium',
    marginTop: 4,
  },
  appointmentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
    gap: 8,
  },
  appointmentServiceTypeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    alignSelf: 'flex-start',
  },
  appointmentServiceTypeBadgeText: {
    fontSize: 12,
    color: '#fff',
    fontFamily: 'NotoNaskhArabic_500Medium',
    marginRight: 4,
  },
  appointmentStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  appointmentStatusBadgeText: {
    fontSize: 11,
    color: '#fff',
    fontFamily: 'NotoNaskhArabic_500Medium',
  },
  appointmentStatusSection: {
    marginTop: 12,
    marginBottom: 8,
    gap: 6,
  },
  appointmentStatusLabel: {
    fontSize: 14,
    color: '#666',
    fontFamily: 'NotoNaskhArabic_500Medium',
    marginBottom: 4,
  },
  appointmentStatusBadgeLarge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    alignSelf: 'flex-start',
    minWidth: 120,
    justifyContent: 'center',
  },
  appointmentStatusBadgeLargeText: {
    fontSize: 15,
    color: '#fff',
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontWeight: '600',
  },
  statusModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  statusModalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 20,
    paddingBottom: 40,
    maxHeight: '70%',
  },
  statusModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  statusModalTitle: {
    fontSize: 20,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    color: '#241b49',
  },
  statusModalList: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  statusModalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 8,
    backgroundColor: '#ffffff',
    gap: 12,
  },
  statusModalItemActive: {
    backgroundColor: 'rgba(152, 132, 180, 0.1)',
    borderWidth: 2,
    borderColor: '#9884b4',
  },
  statusModalItemDisabled: {
    opacity: 0.5,
    backgroundColor: '#f0f0f0',
  },
  statusModalItemText: {
    fontSize: 16,
    fontFamily: 'NotoNaskhArabic_500Medium',
    color: '#333',
    flex: 1,
  },
  statusModalItemTextActive: {
    color: '#9884b4',
    fontFamily: 'NotoNaskhArabic_600SemiBold',
  },
  statusModalItemTextDisabled: {
    color: '#999',
  },
  appointmentType: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    marginLeft: 8,
  },
  appointmentTypeText: {
    fontSize: 14,
    color: '#fff',
    fontFamily: 'NotoNaskhArabic_500Medium',
  },
  appointmentDetailsCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 8,
    flexWrap: 'wrap',
    gap: 8,
  },
  appointmentDetailCompactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginRight: 8,
  },
  appointmentDetailCompactText: {
    fontSize: 13,
    color: '#666',
    fontFamily: 'NotoNaskhArabic_400Regular',
  },
  appointmentDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 12,
    flexWrap: 'wrap',
  },
  appointmentDetailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  appointmentDetailText: {
    fontSize: 14,
    color: '#666',
    fontFamily: 'NotoNaskhArabic_400Regular',
  },
  appointmentActionsCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginRight: 'auto',
  },
  appointmentCallButtonCompact: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#2196F3',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#2196F3',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  appointmentMapsButtonCompact: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#4CAF50',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  appointmentActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginRight: 'auto',
  },
  appointmentCallButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#2196F3',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#2196F3',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  appointmentMapsButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#4CAF50',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  appointmentDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  appointmentTime: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 100,
    marginRight: 24,
  },
  appointmentTimeText: {
    fontSize: 14,
    color: '#666',
    marginRight: 4,
    fontFamily: 'NotoNaskhArabic_400Regular',
  },
  appointmentDate: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 100,
    marginRight: 16,
  },
  appointmentDateText: {
    fontSize: 14,
    color: '#666',
    marginRight: 4,
    fontFamily: 'NotoNaskhArabic_400Regular',
  },
  appointmentEmployee: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 100,
  },
  appointmentEmployeeText: {
    fontSize: 14,
    color: '#666',
    fontFamily: 'NotoNaskhArabic_400Regular',
  },
  appointmentNotesContainer: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  appointmentNotes: {
    fontSize: 13,
    color: '#888',
    fontStyle: 'italic',
    fontFamily: 'NotoNaskhArabic_400Regular',
    lineHeight: 20,
  },
  appointmentServiceType: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginRight: 8,
  },
  appointmentServiceTypeText: {
    fontSize: 12,
    color: '#fff',
    fontFamily: 'NotoNaskhArabic_500Medium',
  },
  appointmentClientPhone: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
  },
  appointmentClientPhoneText: {
    fontSize: 14,
    color: '#666',
    fontFamily: 'NotoNaskhArabic_400Regular',
  },
  appointmentClientPhoneButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#2196F3', // Blue background like a button/tab
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  appointmentClientPhoneButtonText: {
    fontSize: 13,
    color: '#fff', // White text on blue background
    fontFamily: 'NotoNaskhArabic_500Medium',
    fontWeight: '500',
  },
  appointmentDistrict: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
  },
  appointmentDistrictText: {
    fontSize: 14,
    color: '#4CAF50',
    fontFamily: 'NotoNaskhArabic_500Medium',
    textDecorationLine: 'underline',
  },
  cancelButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  cancelButtonText: {
    fontSize: 16,
    color: DesignSystem.colors.primary,
    fontFamily: 'NotoNaskhArabic_500Medium',
  },
  searchResultsConnected: {
    backgroundColor: '#fff',
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
    maxHeight: 300,
  },
  searchResultsSeparator: {
    height: 1,
    backgroundColor: '#e0e0e0',
    marginHorizontal: 16,
  },
  searchResultsDropdown: {
    position: 'absolute',
    top: 60, // Position below the search header
    left: 16,
    right: 16,
    maxHeight: 300,
    backgroundColor: '#fff',
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
    zIndex: 1000,
  },
  searchResultsContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  searchEmptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  searchEmptyText: {
    fontSize: 18,
    color: '#666',
    textAlign: 'center',
    marginTop: 16,
    fontFamily: 'NotoNaskhArabic_500Medium',
  },
  searchEmptySubtext: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    marginTop: 8,
    fontFamily: 'NotoNaskhArabic_400Regular',
  },
  searchResultsList: {
    flex: 1,
  },
  searchResultItem: {
    backgroundColor: '#fff',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  searchResultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  searchResultType: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginLeft: 8,
  },
  searchResultTypeText: {
    fontSize: 12,
    color: '#fff',
    fontFamily: 'NotoNaskhArabic_500Medium',
  },
  searchResultDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  searchResultTime: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
  },
  searchResultTimeText: {
    fontSize: 14,
    color: '#666',
    marginRight: 4,
    fontFamily: 'NotoNaskhArabic_400Regular',
  },
  searchResultDate: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
  },
  searchResultDateText: {
    fontSize: 14,
    color: '#666',
    marginRight: 4,
    fontFamily: 'NotoNaskhArabic_400Regular',
  },
  searchResultEmployee: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchResultEmployeeText: {
    fontSize: 14,
    color: '#666',
    fontFamily: 'NotoNaskhArabic_400Regular',
  },
  searchResultNotes: {
    fontSize: 14,
    color: '#888',
    fontStyle: 'italic',
    marginTop: 4,
    fontFamily: 'NotoNaskhArabic_400Regular',
  },
  
  // Enhanced Ghost event styles for drag preview
  ghostEvent: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 255, 255, 0.98)',
    borderWidth: 2,
    borderColor: '#9884b4',
    borderRadius: 12,
    padding: 0,
    shadowColor: '#9884b4',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 12,
    zIndex: 1000,
  },
  ghostEventContent: {
    padding: 10,
    flex: 1,
    justifyContent: 'space-between',
  },
  ghostEventText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#333',
    marginBottom: 4,
  },
  ghostEventTime: {
    fontSize: 10,
    color: '#666',
    marginBottom: 6,
  },
  ghostEventIndicator: {
    position: 'absolute',
    top: 8,
    right: 8,
    opacity: 0.7,
  },
  // Drop zone styles
  dropZone: {
    position: 'absolute',
    top: 0,
    height: '100%',
    borderRadius: 8,
    borderStyle: 'dashed',
    zIndex: 500,
  },
  
  // Empty cell popup styles
  popupContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
    pointerEvents: 'box-none', // Allow touches to pass through to underlying views
  },
  emptyCellPopup: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    minWidth: 280,
    maxWidth: 320,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
    pointerEvents: 'auto', // Allow touches on the popup itself
  },
  emptyCellPopupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  emptyCellPopupTime: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    fontFamily: 'NotoNaskhArabic_600SemiBold',
  },
  emptyCellPopupCloseButton: {
    padding: 4,
    borderRadius: 20,
    backgroundColor: '#f5f5f5',
  },
  emptyCellPopupActions: {
    gap: 12,
  },
  emptyCellPopupButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    gap: 8,
  },
  addAppointmentButton: {
    backgroundColor: '#9884b4',
    ...DesignSystem.shadows.md,
  },
  highlightButton: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  emptyCellPopupButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    fontFamily: 'NotoNaskhArabic_600SemiBold',
  },
  highlightButtonText: {
    color: '#666',
  },
});

export default CalendarScreen;
