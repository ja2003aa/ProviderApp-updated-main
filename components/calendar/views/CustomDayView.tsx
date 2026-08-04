import React, { useMemo, useRef } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Platform, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { styles, CALENDAR_LTR_ROW, getScheduleEventBarShell, scheduleEventBarHeight, getWeekScheduleEventLayout, scheduleEventTitleText } from '../calendar-styles';
import { getStatusBackgroundColor } from '../../../lib/calendar/bookingStatusColors';
import { CalendarCurrentTimeLine } from '../CalendarCurrentTimeLine';
import { addMinutes, isBefore, isAfter, isEqual, format, startOfDay, addHours } from 'date-fns';
import { ar } from 'date-fns/locale';
import { DesignSystem } from '../../../utils/designSystem';
import { eventMatchesEmployeeColumn } from '../../../lib/calendar/manualBookingHelpers';
import type { CalendarEvent, Employee } from '../../../types/calendar';
import Popover from '../../Popover';
import WorkingHoursView from '../../WorkingHoursView';

export const CustomDayView: React.FC<{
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
    isWithinWorkingHours: (time: Date, employeeId: string) => boolean; // Should be synchronous for rendering
    isDateBookable?: (date: Date, employeeId: string) => { allowed: boolean; reason?: string };
    onAddAppointment?: () => void;
  }> = ({ events, employees, selectedDate, displayDate, calendarType, gregorianToHijri, getHijriMonthName, getWesternMonthName, onPressCell, onPressEvent, onPreviousDay, onNextDay, onGoToToday, onShowDatePicker, cellRefs, showPopoverForCell, isWithinWorkingHours, isDateBookable, onAddAppointment }) => {
  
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
    const singleColumn = employees.length <= 1;
    return events.filter((event) => {
      if (!singleColumn && !eventMatchesEmployeeColumn(event, employee, employees)) return false;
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
              ? `${displayDate.toLocaleDateString('ar-SA-u-nu-latn', { weekday: 'long' })} ${displayDate.getDate()} ${getWesternMonthName(displayDate)}`
              : (() => {
                  const hijriDate = gregorianToHijri(displayDate);
                  const dayName = displayDate.toLocaleDateString('ar-SA-u-nu-latn', { weekday: 'long' });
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
      </View>

      {/* Sticky Employee Headers + fixed Time column */}
      <View style={[styles.stickyHeaderRow, CALENDAR_LTR_ROW]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          nestedScrollEnabled={true}
          scrollEnabled={false}
          style={{ flex: 1 }}
          contentContainerStyle={[styles.dayViewContainer, CALENDAR_LTR_ROW, { minWidth: 'auto' }]}
          ref={headerScrollRef}
        >
          {/* Employee columns; row is LTR so time column stays on the right */}
          {displayEmployees.map((employee, employeeIndex) => (
            <View key={employee.id} style={[styles.employeeColumn, { width: columnWidth, borderRightWidth: employeeIndex === displayEmployees.length - 1 ? 0 : 0.5, borderRightColor: DesignSystem.colors.calendarHairline }]}>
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
          <View style={[styles.timeHeader, { justifyContent: 'center', alignItems: 'center' }]}>
            <View style={{ position: 'absolute', left: 0, bottom: 0, width: StyleSheet.hairlineWidth, height: 12, backgroundColor: DesignSystem.colors.calendarHairline }} />
            <View style={{ position: 'absolute', left: 0, bottom: 12, top: 0, width: StyleSheet.hairlineWidth, backgroundColor: 'red' }} />
            
            <View style={{ position: 'absolute', left: 0, bottom: 0, height: StyleSheet.hairlineWidth, width: 12, backgroundColor: DesignSystem.colors.calendarHairline }} />
            <View style={{ position: 'absolute', left: 12, right: 0, bottom: 0, height: StyleSheet.hairlineWidth, backgroundColor: 'red' }} />
          </View>
        </View>
      </View>

      {/* Scrollable Content: employees horizontally, time column fixed */}
      <View style={styles.scrollableContent}>
        <ScrollView
          showsVerticalScrollIndicator={true}
          nestedScrollEnabled={true}
          style={{ flex: 1 }}
          
        >
          <View style={[styles.scrollableDayRow, CALENDAR_LTR_ROW]}>
            {/* Horizontal scroll for employees */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              nestedScrollEnabled={true}
              style={{ flex: 1 }}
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
              <View style={[styles.dayViewContainer, CALENDAR_LTR_ROW, { minWidth: 'auto' }]}>
                {/* Employee columns; row is LTR so time column stays on the right */}
                {displayEmployees.map((employee, employeeIndex) => {
                  const employeeEvents = getEventsForEmployeeDay(employee);

                  return (
                    <View key={employee.id} style={[styles.employeeColumn, { width: columnWidth, borderRightWidth: 0.5, borderRightColor: DesignSystem.colors.calendarHairline }]}>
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
                          {employeeEvents.map((event, index) => {
                            const { top, height } = getEventPosition(
                              new Date(event.start),
                              new Date(event.end)
                            );

                            return (
                              
                                <TouchableOpacity key={event.id || `event-${index}`} onPress={() => onPressEvent(event)} activeOpacity={0.8}
                                  style={[
                                    getScheduleEventBarShell(event.bookingStatus),
                                    {
                                      position: 'absolute',
                                      top,
                                      height: scheduleEventBarHeight(height),
                                      left: 0,
                                      right: 0,
                                      zIndex: 10,
                                    },
                                  ]}
                                >
                                  <Text style={[styles.eventTitle, scheduleEventTitleText]} numberOfLines={2}>
                                    {event.clientName && event.title 
                                      ? `${event.clientName} - ${event.title}${event.numberOfPeople && event.numberOfPeople > 1 ? ` (${event.numberOfPeople})` : ''}`
                                      : `${event.clientName || event.title || 'موعد'}${event.numberOfPeople && event.numberOfPeople > 1 ? ` (${event.numberOfPeople})` : ''}`}
                                  </Text>
                                </TouchableOpacity>
                              
                            );
                          })}
                        </View>
                      )}
                    </View>
                  );
                })}

                {currentTimeLinePosition !== null && (
                  <CalendarCurrentTimeLine top={currentTimeLinePosition} />
                )}
              </View>
            </ScrollView>

            {/* Fixed Time column on the right */}
            <View style={styles.timeColumn}>
              <View style={styles.timeHeaderSpacer} />
              {timeSlots.map((time, index) => (
                <View key={index} style={styles.timeSlot}>
                  <Text style={styles.timeText}>{formatTimeSlot(time)}</Text>
                  <View style={{ position: 'absolute', left: 0, bottom: 0, width: 12, height: StyleSheet.hairlineWidth, backgroundColor: DesignSystem.colors.calendarHairline }} />
                  <View style={{ position: 'absolute', left: 12, right: 0, bottom: 0, height: StyleSheet.hairlineWidth, backgroundColor: 'red' }} />
                </View>
              ))}
            </View>
          </View>
        </ScrollView>
      </View>
    </View>
  );
};
