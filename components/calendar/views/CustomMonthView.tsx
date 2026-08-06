import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Platform, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { styles, CALENDAR_LTR_ROW } from '../calendar-styles';
import { getStatusBackgroundColor, getTravelGhostBarExtras } from '../../../lib/calendar/bookingStatusColors';
import { formatScheduleGridEventLabel } from '../../../lib/calendar/personalEvent';
import { CalendarCurrentTimeLine } from '../CalendarCurrentTimeLine';
import { addMinutes, isBefore, isAfter, isEqual, format, startOfDay, addHours } from 'date-fns';
import { ar } from 'date-fns/locale';
import { DesignSystem } from '../../../utils/designSystem';
import type { CalendarEvent, Employee } from '../../../types/calendar';
import Popover from '../../Popover';
import WorkingHoursView from '../../WorkingHoursView';
import moment from 'moment-hijri';

export const CustomMonthView: React.FC<{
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
}> = ({ events, selectedDate, currentMonth, calendarType, gregorianToHijri, getGregorianMonthName, getHijriMonthLength, generateHijriMonthDays, generateGregorianMonthDays, hijriCurrentMonth, onPressCell, onPressEvent, onPreviousMonth, onNextMonth, onPreviousYear, onNextYear, onGoToToday }) => {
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
      </View>
      
             {/* Day names header (RTL via I18nManager) */}
       <View style={[styles.monthDayNames, CALENDAR_LTR_ROW]}>
         {[...arabicDayNames].reverse().map((dayName, index) => (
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
             const week = monthDays.slice(i, i + 7);
             week.reverse();
             weeks.push(week);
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
                       <View
                         key={eventIndex}
                         style={[
                           styles.monthEvent,
                           {
                             backgroundColor: getStatusBackgroundColor(event.bookingStatus),
                             ...(getTravelGhostBarExtras(event.bookingStatus) || {}),
                           },
                         ]}
                       >
                         <Text style={styles.monthEventText} numberOfLines={1}>
                           {formatScheduleGridEventLabel(event)}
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
