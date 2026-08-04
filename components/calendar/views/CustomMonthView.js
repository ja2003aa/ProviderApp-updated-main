"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CustomMonthView = void 0;
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
const vector_icons_1 = require("@expo/vector-icons");
const calendar_styles_1 = require("../calendar-styles");
const designSystem_1 = require("../../../utils/designSystem");
const moment_hijri_1 = __importDefault(require("moment-hijri"));
const CustomMonthView = ({ events, selectedDate, currentMonth, calendarType, gregorianToHijri, getGregorianMonthName, getHijriMonthLength, generateHijriMonthDays, generateGregorianMonthDays, hijriCurrentMonth, onPressCell, onPressEvent, onPreviousMonth, onNextMonth, onPreviousYear, onNextYear, onGoToToday, onSearchPress }) => {
    const screenWidth = react_native_1.Dimensions.get('window').width;
    const dayWidth = (screenWidth - 40) / 7; // 7 days
    // Arabic day names - Sunday to Saturday (RTL order for Saudi Arabia)
    const arabicDayNames = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    // Hijri month names
    const hijriMonthNames = [
        'محرم', 'صفر', 'ربيع الأول', 'ربيع الثاني', 'جمادى الأولى', 'جمادى الآخرة',
        'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'
    ];
    const getHijriMonthName = (date) => {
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
        const firstHijriDay = (0, moment_hijri_1.default)().iYear(hijriCurrentMonth.year).iMonth(hijriCurrentMonth.month - 1).iDate(1).toDate();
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
            const hijriMoment = (0, moment_hijri_1.default)().iYear(hijriCurrentMonth.year).iMonth(hijriCurrentMonth.month - 1).iDate(day);
            monthDays.push(hijriMoment.toDate());
        }
        // Fill remaining slots to complete 6 weeks (42 days total)
        while (monthDays.length < 42) {
            monthDays.push(null); // Empty slots
        }
    }
    else {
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
    const getLocalDateString = (d) => {
        const year = d.getFullYear();
        const month = d.getMonth();
        const day = d.getDate();
        return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    };
    const getEventsForDate = (date) => {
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
    const isCurrentMonth = (date) => {
        if (calendarType === 'gregorian') {
            return date.getMonth() === currentMonth.getMonth() &&
                date.getFullYear() === currentMonth.getFullYear();
        }
        else {
            // For Hijri calendar, check if the date falls within the current Hijri month
            const dateHijri = gregorianToHijri(date);
            return dateHijri.month === hijriCurrentMonth.month &&
                dateHijri.year === hijriCurrentMonth.year;
        }
    };
    // Check if date is today
    const isToday = (date) => {
        if (calendarType === 'gregorian') {
            const today = new Date();
            return date.getDate() === today.getDate() &&
                date.getMonth() === today.getMonth() &&
                date.getFullYear() === today.getFullYear();
        }
        else {
            // For Hijri calendar, check if it's today's Hijri date
            const today = new Date();
            const todayHijri = gregorianToHijri(today);
            const dateHijri = gregorianToHijri(date);
            return dateHijri.day === todayHijri.day &&
                dateHijri.month === todayHijri.month &&
                dateHijri.year === todayHijri.year;
        }
    };
    return (<react_native_1.View style={calendar_styles_1.styles.monthViewContainer}>
      {/* Month header with navigation */}
      <react_native_1.View style={[calendar_styles_1.styles.monthHeader, calendar_styles_1.CALENDAR_LTR_ROW]}>
        <react_native_1.TouchableOpacity onPress={onPreviousMonth} style={calendar_styles_1.styles.dateNavButton}>
          <vector_icons_1.Ionicons name="chevron-back" size={22} color={designSystem_1.DesignSystem.colors.calendarSecondary}/>
        </react_native_1.TouchableOpacity>
        <react_native_1.Text style={calendar_styles_1.styles.monthTitle}>
          {calendarType === 'gregorian'
            ? `${getGregorianMonthName(currentMonth)} ${currentMonth.getFullYear()}`
            : `${hijriMonthNames[hijriCurrentMonth.month - 1]} ${hijriCurrentMonth.year}`}
        </react_native_1.Text>
        <react_native_1.TouchableOpacity onPress={onNextMonth} style={calendar_styles_1.styles.dateNavButton}>
          <vector_icons_1.Ionicons name="chevron-forward" size={22} color={designSystem_1.DesignSystem.colors.calendarSecondary}/>
        </react_native_1.TouchableOpacity>
        <react_native_1.TouchableOpacity onPress={onGoToToday} style={calendar_styles_1.styles.todayButton}>
          <react_native_1.Text style={calendar_styles_1.styles.todayButtonText}>اليوم</react_native_1.Text>
        </react_native_1.TouchableOpacity>
        {onSearchPress && (<react_native_1.TouchableOpacity onPress={onSearchPress} style={calendar_styles_1.styles.headerIcon}>
            <vector_icons_1.Ionicons name="search" size={22} color={designSystem_1.DesignSystem.colors.calendarSecondary}/>
          </react_native_1.TouchableOpacity>)}
      </react_native_1.View>
      
             {/* Day names header (RTL via I18nManager) */}
       <react_native_1.View style={[calendar_styles_1.styles.monthDayNames, calendar_styles_1.CALENDAR_LTR_ROW]}>
         {[...arabicDayNames].reverse().map((dayName, index) => (<react_native_1.View key={index} style={[calendar_styles_1.styles.monthDayName, { width: dayWidth }]}>
             <react_native_1.Text style={calendar_styles_1.styles.monthDayNameText}>{dayName}</react_native_1.Text>
           </react_native_1.View>))}
       </react_native_1.View>
      
             {/* Month grid (RTL via I18nManager) */}
       <react_native_1.View style={calendar_styles_1.styles.monthGrid}>
         {(() => {
            const weeks = [];
            for (let i = 0; i < monthDays.length; i += 7) {
                const week = monthDays.slice(i, i + 7);
                week.reverse();
                weeks.push(week);
            }
            return weeks.map((week, weekIndex) => (<react_native_1.View key={weekIndex} style={[calendar_styles_1.styles.monthWeek, calendar_styles_1.CALENDAR_LTR_ROW]}>
               {week.map((date, dayIndex) => {
                    if (!date) {
                        // Empty slot - no borders for empty days
                        return (<react_native_1.View key={dayIndex} style={[calendar_styles_1.styles.monthDay, { width: dayWidth, borderWidth: 0 }]}>
                       <react_native_1.Text style={calendar_styles_1.styles.monthDayNumber}></react_native_1.Text>
                     </react_native_1.View>);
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
                    return (<react_native_1.TouchableOpacity key={dayIndex} style={[
                            calendar_styles_1.styles.monthDay,
                            { width: dayWidth },
                            !isCurrentMonthDay && calendar_styles_1.styles.monthDayOther,
                            isSelectedDate && !isTodayDate && calendar_styles_1.styles.monthDaySelected,
                            isTodayDate && calendar_styles_1.styles.monthDayToday,
                        ]} onPress={() => onPressCell(date)} activeOpacity={0.7}>
                     <react_native_1.Text style={[
                            calendar_styles_1.styles.monthDayNumber,
                            !isCurrentMonthDay && calendar_styles_1.styles.monthDayNumberOther,
                            isTodayDate && calendar_styles_1.styles.monthDayNumberToday,
                            isSelectedDate && !isTodayDate && calendar_styles_1.styles.monthDayNumberSelected,
                        ]}>
                       {displayDay}
                     </react_native_1.Text>
                     
                     {/* Events for this day */}
                     {eventsForDate.slice(0, 2).map((event, eventIndex) => (<react_native_1.View key={eventIndex} style={calendar_styles_1.styles.monthEvent}>
                         <react_native_1.Text style={calendar_styles_1.styles.monthEventText} numberOfLines={1}>
                           {event.clientName && event.title
                                ? `${event.clientName} - ${event.title}`
                                : event.clientName || event.title || 'موعد'}
                         </react_native_1.Text>
                       </react_native_1.View>))}
                     
                     {/* Show more events indicator */}
                     {eventsForDate.length > 2 && (<react_native_1.Text style={calendar_styles_1.styles.monthMoreEvents}>
                         +{eventsForDate.length - 2} أكثر
                       </react_native_1.Text>)}
                   </react_native_1.TouchableOpacity>);
                })}
             </react_native_1.View>));
        })()}
       </react_native_1.View>
    </react_native_1.View>);
};
exports.CustomMonthView = CustomMonthView;
