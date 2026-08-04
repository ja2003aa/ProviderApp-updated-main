"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CustomWeekView = void 0;
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
const vector_icons_1 = require("@expo/vector-icons");
const calendar_styles_1 = require("../calendar-styles");
const CalendarCurrentTimeLine_1 = require("../CalendarCurrentTimeLine");
const date_fns_1 = require("date-fns");
const designSystem_1 = require("../../../utils/designSystem");
const manualBookingHelpers_1 = require("../../../lib/calendar/manualBookingHelpers");
const CustomWeekView = ({ events, employees, selectedDate, displayDate, calendarType, gregorianToHijri, getHijriMonthName, getWesternMonthName, onPressCell, onPressEvent, onPreviousWeek, onNextWeek, onGoToToday, onShowDatePicker, cellRefs, showPopoverForCell, onSearchPress, isWithinWorkingHours, isDateBookable, onAddAppointment }) => {
    const screenWidth = react_native_1.Dimensions.get('window').width;
    const columnWidth = (screenWidth - 60) / 7; // 7 days for week view (time column is separate)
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
    // Generate week days based on calendar type
    const weekDays = [];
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
    }
    else {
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
    // Reverse to make it RTL inside the LTR container (Sunday on the right)
    weekDays.reverse();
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
        let positionInGrid;
        if (saudiHour >= 8) {
            positionInGrid = (saudiHour - 8) * 60 + saudiMinute;
        }
        else {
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
            if (weekDay.getDate() === today.getDate() &&
                weekDay.getMonth() === today.getMonth() &&
                weekDay.getFullYear() === today.getFullYear()) {
                return i;
            }
        }
        return null;
    };
    const todayColumnIndex = getTodayColumnIndex();
    // Get events for a specific day, time, and employee with overlapping handling
    // CRITICAL: This function does NOT filter by bookingStatus - ALL appointments are shown
    // regardless of status (confirmed, cancelled, completed, etc.)
    const getEventsForDayAndTime = (day, time, employee) => {
        const eventsInDay = events.filter(event => {
            if (!(0, manualBookingHelpers_1.eventMatchesEmployeeColumn)(event, employee, employees))
                return false;
            const eventStart = new Date(event.start);
            // CRITICAL: Compare dates using local date strings to avoid timezone issues
            // Helper function to normalize dates to local date string (YYYY-MM-DD) for comparison
            const getLocalDateString = (d) => {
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
        const slotEnd = (0, date_fns_1.addMinutes)(slotStart, 60);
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
        const groupedEvents = [];
        const processedEvents = new Set();
        eventsInSlot.forEach(event => {
            if (processedEvents.has(event.id))
                return;
            const eventStart = new Date(event.start);
            const eventEnd = new Date(event.end);
            // Find all events that actually overlap with this event (not just the slot)
            const overlappingEvents = eventsInSlot.filter(otherEvent => {
                if (otherEvent.id === event.id || processedEvents.has(otherEvent.id))
                    return false;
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
    const getEventStyle = (event, time, groupIndex = 0, groupSize = 1) => {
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
            position: 'absolute',
            top,
            height,
            left,
            width: eventWidth - 2,
            backgroundColor: designSystem_1.DesignSystem.colors.calendarEventFill,
            borderLeftWidth: 3,
            borderLeftColor: designSystem_1.DesignSystem.colors.primary,
            borderRadius: 8,
            paddingHorizontal: 6,
            paddingVertical: 5,
            zIndex: groupSize > 1 ? groupIndex + 1 : 1,
        };
    };
    return (<react_native_1.View style={calendar_styles_1.styles.dayViewWrapper}>
      {/* Sticky Date Header */}
      <react_native_1.View style={[calendar_styles_1.styles.stickyDateHeader, calendar_styles_1.CALENDAR_LTR_ROW]}>
        <react_native_1.TouchableOpacity onPress={onPreviousWeek} style={calendar_styles_1.styles.dateNavButton}>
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
        <react_native_1.TouchableOpacity onPress={onNextWeek} style={calendar_styles_1.styles.dateNavButton}>
          <vector_icons_1.Ionicons name="chevron-forward" size={22} color={designSystem_1.DesignSystem.colors.calendarSecondary}/>
        </react_native_1.TouchableOpacity>
        <react_native_1.TouchableOpacity onPress={onGoToToday} style={calendar_styles_1.styles.todayButton}>
          <react_native_1.Text style={calendar_styles_1.styles.todayButtonText}>اليوم</react_native_1.Text>
        </react_native_1.TouchableOpacity>
        {onSearchPress && (<react_native_1.TouchableOpacity onPress={onSearchPress} style={calendar_styles_1.styles.headerIcon}>
            <vector_icons_1.Ionicons name="search" size={22} color={designSystem_1.DesignSystem.colors.calendarSecondary}/>
          </react_native_1.TouchableOpacity>)}
      </react_native_1.View>

      {/* Sticky Day Headers - Match the exact layout of scrollable content */}
      <react_native_1.View style={[calendar_styles_1.styles.dayViewContainer, calendar_styles_1.CALENDAR_LTR_ROW]}>
        {/* Day columns; LTR row keeps time column on the physical right */}
        {weekDays.map((day, dayIndex) => (<react_native_1.View key={dayIndex} style={[calendar_styles_1.styles.employeeColumn, { width: columnWidth, borderRightWidth: dayIndex === weekDays.length - 1 ? 0 : 0.5, borderRightColor: designSystem_1.DesignSystem.colors.calendarHairline }]}>
            {/* Day header */}
            <react_native_1.View style={calendar_styles_1.styles.employeeHeader}>
              <react_native_1.Text style={calendar_styles_1.styles.employeeName}>
                {arabicDayNames[day.getDay()]}
              </react_native_1.Text>
              <react_native_1.Text style={calendar_styles_1.styles.employeeInitials}>
                {calendarType === 'hijri' ? gregorianToHijri(day).day : day.getDate()}
              </react_native_1.Text>
            </react_native_1.View>
          </react_native_1.View>))}
        
        {/* Time column (physical right via CALENDAR_LTR_ROW) */}
        <react_native_1.View style={calendar_styles_1.styles.timeColumn}>
          <react_native_1.View style={[calendar_styles_1.styles.timeHeader, { justifyContent: 'center', alignItems: 'center' }]}>
            <react_native_1.View style={{ position: 'absolute', left: 0, bottom: 0, width: StyleSheet.hairlineWidth, height: 12, backgroundColor: designSystem_1.DesignSystem.colors.calendarHairline }}/>
            <react_native_1.View style={{ position: 'absolute', left: 0, bottom: 12, top: 0, width: StyleSheet.hairlineWidth, backgroundColor: 'red' }}/>
            
            <react_native_1.View style={{ position: 'absolute', left: 0, bottom: 0, height: StyleSheet.hairlineWidth, width: 12, backgroundColor: designSystem_1.DesignSystem.colors.calendarHairline }}/>
            <react_native_1.View style={{ position: 'absolute', left: 12, right: 0, bottom: 0, height: StyleSheet.hairlineWidth, backgroundColor: 'red' }}/>
          </react_native_1.View>
        </react_native_1.View>
      </react_native_1.View>

      {/* Scrollable Content */}
      <react_native_1.View style={calendar_styles_1.styles.scrollableContent}>
        <react_native_1.ScrollView horizontal={false} showsHorizontalScrollIndicator={false} nestedScrollEnabled={true}>
          <react_native_1.ScrollView showsVerticalScrollIndicator={true} nestedScrollEnabled={true} style={{ flex: 1 }}>
            <react_native_1.View style={[calendar_styles_1.styles.dayViewContainer, calendar_styles_1.CALENDAR_LTR_ROW]}>
              {/* Day columns; LTR row keeps time column on the physical right */}
              {weekDays.map((day, dayIndex) => (<react_native_1.View key={dayIndex} style={[calendar_styles_1.styles.employeeColumn, { width: columnWidth, borderRightWidth: 0.5, borderRightColor: designSystem_1.DesignSystem.colors.calendarHairline }]}>
                  {/* Empty space for sticky header */}
                  <react_native_1.View style={calendar_styles_1.styles.employeeHeaderSpacer}/>
                  
                  {/* Time slots for this day */}
                  {timeSlots.map((time, index) => {
                // تجميع مواعيد صاحبة الحساب (عمود واحد في الجدول) لهذا اليوم والوقت
                const eventGroups = employees.map(employee => getEventsForDayAndTime(day, time, employee)).flat();
                const effectiveEmployeeId = employees[0]?.id ?? '';
                const slotDate = new Date(day.getFullYear(), day.getMonth(), day.getDate(), time.getHours(), time.getMinutes(), 0, 0);
                const dateBookable = effectiveEmployeeId && isDateBookable
                    ? isDateBookable(slotDate, effectiveEmployeeId)
                    : { allowed: true };
                const inWorkingHours = effectiveEmployeeId && isWithinWorkingHours
                    ? isWithinWorkingHours(slotDate, effectiveEmployeeId)
                    : true;
                const isAvailable = dateBookable.allowed && inWorkingHours;
                return (<react_native_1.TouchableOpacity key={index} ref={(ref) => {
                        const cellKey = `week-${day.getTime()}-${time.getTime()}`;
                        if (ref) {
                            cellRefs.set(cellKey, { current: ref });
                        }
                    }} style={[
                        calendar_styles_1.styles.employeeTimeSlot,
                        !isAvailable && calendar_styles_1.styles.employeeTimeSlotDisabled,
                    ]} onPress={() => {
                        if (!isAvailable)
                            return;
                        onPressCell(slotDate, '');
                    }} activeOpacity={isAvailable ? 0.7 : 1} disabled={!isAvailable}>
                        {eventGroups.map((eventGroup, groupIndex) => eventGroup.map((event, eventIndex) => (<react_native_1.TouchableOpacity key={event.id || `event-${groupIndex}-${eventIndex}`} onPress={() => onPressEvent(event)} activeOpacity={0.8} style={[
                            getEventStyle(event, time, eventIndex, eventGroup.length),
                            {
                                // بدون ظلال نص إضافية — وضوح كامل للنص
                                shadowColor: "#000000", shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2,
                            }
                        ]}>
                              <react_native_1.View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 2 }}>
                                <react_native_1.Text style={calendar_styles_1.styles.eventTitle} numberOfLines={1}>
                                  {event.clientName && event.title
                            ? `${event.clientName} - ${event.title}`
                            : event.clientName || event.title || 'موعد'}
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
                              </react_native_1.TouchableOpacity>)))}
                      </react_native_1.TouchableOpacity>);
            })}
                </react_native_1.View>))}
              
              
              
              {currentTimeLinePosition !== null && todayColumnIndex !== null && (<CalendarCurrentTimeLine_1.CalendarCurrentTimeLine top={currentTimeLinePosition} left={todayColumnIndex * columnWidth} width={columnWidth}/>)}
              
              {/* Fixed Time column on the physical right */}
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
        </react_native_1.ScrollView>
      </react_native_1.View>
    </react_native_1.View>);
};
exports.CustomWeekView = CustomWeekView;
