"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.CustomDayView = void 0;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const vector_icons_1 = require("@expo/vector-icons");
const calendar_styles_1 = require("../calendar-styles");
const CalendarCurrentTimeLine_1 = require("../CalendarCurrentTimeLine");
const designSystem_1 = require("../../../utils/designSystem");
const manualBookingHelpers_1 = require("../../../lib/calendar/manualBookingHelpers");
const CustomDayView = ({ events, employees, selectedDate, displayDate, calendarType, gregorianToHijri, getHijriMonthName, getWesternMonthName, onPressCell, onPressEvent, onPreviousDay, onNextDay, onGoToToday, onShowDatePicker, cellRefs, showPopoverForCell, isWithinWorkingHours, isDateBookable, onSearchPress, onAddAppointment }) => {
    // Helper function to normalize dates to local date string (YYYY-MM-DD) for comparison
    // This handles timezone issues by comparing dates in local timezone
    const getLocalDateString = (date) => {
        const year = date.getFullYear();
        const month = date.getMonth();
        const day = date.getDate();
        return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    };
    const screenWidth = react_native_1.Dimensions.get('window').width;
    const columnWidth = employees.length > 0 ? (screenWidth - 60) / employees.length : screenWidth - 60;
    const displayEmployees = employees;
    // Refs to keep employee header row in sync with horizontal scroll of body
    const headerScrollRef = (0, react_1.useRef)(null);
    const bodyHorizontalScrollRef = (0, react_1.useRef)(null);
    // Generate time slots from 8 AM to 7 AM next day (24 hours) - 1 hour intervals
    const timeSlots = [];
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
    const getEventsForEmployeeDay = (employee) => {
        const selectedDateString = getLocalDateString(selectedDate);
        return events.filter((event) => {
            if (!(0, manualBookingHelpers_1.eventMatchesEmployeeColumn)(event, employee, employees))
                return false;
            const eventStart = new Date(event.start);
            const eventDateString = getLocalDateString(eventStart);
            return eventDateString === selectedDateString;
        });
    };
    const getEventPosition = (start, end) => {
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
        const isToday = now.getUTCDate() === selectedDate.getDate() &&
            now.getUTCMonth() === selectedDate.getMonth() &&
            now.getUTCFullYear() === selectedDate.getFullYear();
        if (!isToday)
            return null;
        let positionInGrid;
        if (saudiHour >= 8) {
            positionInGrid = (saudiHour - 8) * 60 + saudiMinute;
        }
        else {
            positionInGrid = 16 * 60 + saudiHour * 60 + saudiMinute;
        }
        if (positionInGrid >= 0 && positionInGrid <= 24 * 60) {
            return positionInGrid;
        }
        return null;
    };
    const currentTimeLinePosition = getCurrentTimeLinePosition();
    return (<react_native_1.View style={calendar_styles_1.styles.dayViewWrapper}>
      {/* Sticky Date Header */}
      <react_native_1.View style={[calendar_styles_1.styles.stickyDateHeader, calendar_styles_1.CALENDAR_LTR_ROW]}>
        <react_native_1.TouchableOpacity onPress={onPreviousDay} style={calendar_styles_1.styles.dateNavButton}>
          <vector_icons_1.Ionicons name="chevron-back" size={22} color={designSystem_1.DesignSystem.colors.calendarSecondary}/>
        </react_native_1.TouchableOpacity>
        <react_native_1.TouchableOpacity style={calendar_styles_1.styles.dateDisplay} onPress={onShowDatePicker}>
          <react_native_1.Text style={calendar_styles_1.styles.dateText}>
            {calendarType === 'gregorian'
            ? `${displayDate.toLocaleDateString('ar-SA-u-nu-latn', { weekday: 'long' })} ${displayDate.getDate()} ${getWesternMonthName(displayDate)}`
            : (() => {
                const hijriDate = gregorianToHijri(displayDate);
                const dayName = displayDate.toLocaleDateString('ar-SA-u-nu-latn', { weekday: 'long' });
                return `${dayName} ${hijriDate.day} ${getHijriMonthName(displayDate)}`;
            })()}
          </react_native_1.Text>
        </react_native_1.TouchableOpacity>
        <react_native_1.TouchableOpacity onPress={onNextDay} style={calendar_styles_1.styles.dateNavButton}>
          <vector_icons_1.Ionicons name="chevron-forward" size={22} color={designSystem_1.DesignSystem.colors.calendarSecondary}/>
        </react_native_1.TouchableOpacity>
        <react_native_1.TouchableOpacity onPress={onGoToToday} style={calendar_styles_1.styles.todayButton}>
          <react_native_1.Text style={calendar_styles_1.styles.todayButtonText}>اليوم</react_native_1.Text>
        </react_native_1.TouchableOpacity>
        {onSearchPress && (<react_native_1.TouchableOpacity onPress={onSearchPress} style={calendar_styles_1.styles.headerIcon}>
            <vector_icons_1.Ionicons name="search" size={22} color={designSystem_1.DesignSystem.colors.calendarSecondary}/>
          </react_native_1.TouchableOpacity>)}
      </react_native_1.View>

      {/* Sticky Employee Headers + fixed Time column */}
      <react_native_1.View style={[calendar_styles_1.styles.stickyHeaderRow, calendar_styles_1.CALENDAR_LTR_ROW]}>
        <react_native_1.ScrollView horizontal showsHorizontalScrollIndicator={false} nestedScrollEnabled={true} scrollEnabled={false} style={{ flex: 1 }} contentContainerStyle={[calendar_styles_1.styles.dayViewContainer, calendar_styles_1.CALENDAR_LTR_ROW, { minWidth: 'auto' }]} ref={headerScrollRef}>
          {/* Employee columns; row is LTR so time column stays on the right */}
          {displayEmployees.map((employee, employeeIndex) => (<react_native_1.View key={employee.id} style={[calendar_styles_1.styles.employeeColumn, { width: columnWidth, borderRightWidth: employeeIndex === displayEmployees.length - 1 ? 0 : 0.5, borderRightColor: designSystem_1.DesignSystem.colors.calendarHairline }]}>
              {/* Employee header */}
              <react_native_1.View style={calendar_styles_1.styles.employeeHeader}>
                <react_native_1.View style={calendar_styles_1.styles.employeeTextContainer}>
                  <react_native_1.Text style={calendar_styles_1.styles.employeeName}>{employee.name}</react_native_1.Text>
                </react_native_1.View>
              </react_native_1.View>
            </react_native_1.View>))}
        </react_native_1.ScrollView>
        {/* Fixed time header */}
        <react_native_1.View style={calendar_styles_1.styles.timeColumn}>
          <react_native_1.View style={[calendar_styles_1.styles.timeHeader, { justifyContent: 'center', alignItems: 'center' }]}>
            <react_native_1.View style={{ position: 'absolute', left: 0, bottom: 0, width: StyleSheet.hairlineWidth, height: 12, backgroundColor: designSystem_1.DesignSystem.colors.calendarHairline }}/>
            <react_native_1.View style={{ position: 'absolute', left: 0, bottom: 12, top: 0, width: StyleSheet.hairlineWidth, backgroundColor: 'red' }}/>
            
            <react_native_1.View style={{ position: 'absolute', left: 0, bottom: 0, height: StyleSheet.hairlineWidth, width: 12, backgroundColor: designSystem_1.DesignSystem.colors.calendarHairline }}/>
            <react_native_1.View style={{ position: 'absolute', left: 12, right: 0, bottom: 0, height: StyleSheet.hairlineWidth, backgroundColor: 'red' }}/>
          </react_native_1.View>
        </react_native_1.View>
      </react_native_1.View>

      {/* Scrollable Content: employees horizontally, time column fixed */}
      <react_native_1.View style={calendar_styles_1.styles.scrollableContent}>
        <react_native_1.ScrollView showsVerticalScrollIndicator={true} nestedScrollEnabled={true} style={{ flex: 1 }}>
          <react_native_1.View style={[calendar_styles_1.styles.scrollableDayRow, calendar_styles_1.CALENDAR_LTR_ROW]}>
            {/* Horizontal scroll for employees */}
            <react_native_1.ScrollView horizontal showsHorizontalScrollIndicator={false} nestedScrollEnabled={true} style={{ flex: 1 }} ref={bodyHorizontalScrollRef} scrollEventThrottle={16} onScroll={(event) => {
            if (headerScrollRef.current) {
                headerScrollRef.current.scrollTo({
                    x: event.nativeEvent.contentOffset.x,
                    y: 0,
                    animated: false,
                });
            }
        }}>
              <react_native_1.View style={[calendar_styles_1.styles.dayViewContainer, calendar_styles_1.CALENDAR_LTR_ROW, { minWidth: 'auto' }]}>
                {/* Employee columns; row is LTR so time column stays on the right */}
                {displayEmployees.map((employee, employeeIndex) => {
            const employeeEvents = getEventsForEmployeeDay(employee);
            return (<react_native_1.View key={employee.id} style={[calendar_styles_1.styles.employeeColumn, { width: columnWidth, borderRightWidth: 0.5, borderRightColor: designSystem_1.DesignSystem.colors.calendarHairline }]}>
                      {/* Empty space for sticky header */}
                      <react_native_1.View style={calendar_styles_1.styles.employeeHeaderSpacer}/>
                      
                      {/* Time slots for this employee (clickable cells) */}
                      {timeSlots.map((time, index) => {
                    // Check if date is bookable (max booking period check)
                    const dateBookable = isDateBookable ? isDateBookable(time, employee.id) : { allowed: true };
                    // isWithinWorkingHours should be synchronous for rendering (passed as isWithinWorkingHoursSync)
                    const inWorkingHours = isWithinWorkingHours(time, employee.id);
                    // Time slot is available only if date is bookable AND within working hours
                    const isAvailable = dateBookable.allowed && inWorkingHours;
                    return (<react_native_1.TouchableOpacity key={index} ref={(ref) => {
                            const cellKey = `${employee.id}-${time.getTime()}`;
                            if (ref && cellRefs) {
                                cellRefs.set(cellKey, { current: ref });
                            }
                        }} style={[
                            calendar_styles_1.styles.employeeTimeSlot,
                            !isAvailable && calendar_styles_1.styles.employeeTimeSlotDisabled,
                        ]} onPress={() => {
                            if (!isAvailable)
                                return;
                            onPressCell(time, employee.id);
                        }} activeOpacity={isAvailable ? 0.7 : 1} disabled={!isAvailable}/>);
                })}

                      {/* Absolute overlay for this employee's events */}
                      {employeeEvents.length > 0 && (<react_native_1.View pointerEvents="box-none" style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                    }}>
                          {employeeEvents.map((event, index) => {
                        const { top, height } = getEventPosition(new Date(event.start), new Date(event.end));
                        return (<react_native_1.TouchableOpacity key={event.id || `event-${index}`} onPress={() => onPressEvent(event)} activeOpacity={0.8} style={[
                                {
                                    position: 'absolute',
                                    top,
                                    height,
                                    left: 4,
                                    right: 4,
                                    zIndex: 10,
                                    backgroundColor: designSystem_1.DesignSystem.colors.calendarEventFill,
                                    borderLeftWidth: 4,
                                    borderLeftColor: designSystem_1.DesignSystem.colors.primary,
                                    borderRadius: 8,
                                    paddingHorizontal: 8,
                                    paddingVertical: 6,
                                },
                            ]}>
                                  <react_native_1.View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 2 }}>
                                    <react_native_1.Text style={calendar_styles_1.styles.eventTitle} numberOfLines={1}>
                                      {event.clientName && event.title
                                ? `${event.clientName} - ${event.title}${event.numberOfPeople && event.numberOfPeople > 1 ? ` (${event.numberOfPeople})` : ''}`
                                : `${event.clientName || event.title || 'موعد'}${event.numberOfPeople && event.numberOfPeople > 1 ? ` (${event.numberOfPeople})` : ''}`}
                                    </react_native_1.Text>
                                    {event.serviceType === 'home' && (<react_native_1.View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'transparent', paddingHorizontal: 4, paddingVertical: 2, borderRadius: 4, marginTop: 2 }}>
                                    <vector_icons_1.Ionicons name="business" size={10} color="#666" style={{ marginLeft: 2 }}/>
                                    <react_native_1.Text style={{ fontSize: 9, color: '#666', fontFamily: 'NotoNaskhArabic_500Medium' }}>في الاستوديو</react_native_1.Text>
                                  </react_native_1.View>)}
                                    {event.serviceType === 'location' && (<react_native_1.View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'transparent', paddingHorizontal: 4, paddingVertical: 2, borderRadius: 4, marginTop: 2 }}>
                                    <vector_icons_1.Ionicons name="location" size={10} color="#666" style={{ marginLeft: 2 }}/>
                                    <react_native_1.Text style={{ fontSize: 9, color: '#666', fontFamily: 'NotoNaskhArabic_500Medium' }}>موقع</react_native_1.Text>
                                  </react_native_1.View>)}
                                  </react_native_1.View>
                                  <react_native_1.Text style={calendar_styles_1.styles.eventTime} numberOfLines={1}>
                                    {(0, manualBookingHelpers_1.getTimeString)(new Date(event.start))} - {(0, manualBookingHelpers_1.getTimeString)(new Date(event.end))}
                                  </react_native_1.Text>
                                </react_native_1.TouchableOpacity>);
                    })}
                        </react_native_1.View>)}
                    </react_native_1.View>);
        })}

                {currentTimeLinePosition !== null && (<CalendarCurrentTimeLine_1.CalendarCurrentTimeLine top={currentTimeLinePosition}/>)}
              </react_native_1.View>
            </react_native_1.ScrollView>

            {/* Fixed Time column on the right */}
            <react_native_1.View style={calendar_styles_1.styles.timeColumn}>
              <react_native_1.View style={calendar_styles_1.styles.timeHeaderSpacer}/>
              {timeSlots.map((time, index) => (<react_native_1.View key={index} style={calendar_styles_1.styles.timeSlot}>
                  <react_native_1.Text style={calendar_styles_1.styles.timeText}>{formatTimeSlot(time)}</react_native_1.Text>
                  <react_native_1.View style={{ position: 'absolute', left: 0, bottom: 0, width: 12, height: StyleSheet.hairlineWidth, backgroundColor: designSystem_1.DesignSystem.colors.calendarHairline }}/>
                  <react_native_1.View style={{ position: 'absolute', left: 12, right: 0, bottom: 0, height: StyleSheet.hairlineWidth, backgroundColor: 'red' }}/>
                </react_native_1.View>))}
            </react_native_1.View>
          </react_native_1.View>
        </react_native_1.ScrollView>
      </react_native_1.View>
    </react_native_1.View>);
};
exports.CustomDayView = CustomDayView;
