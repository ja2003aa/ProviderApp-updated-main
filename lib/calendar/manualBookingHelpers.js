"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toTeamMemberForBooking = toTeamMemberForBooking;
exports.eventMatchesEmployeeColumn = eventMatchesEmployeeColumn;
exports.localDateKey = localDateKey;
exports.getScheduleWindowMinutes = getScheduleWindowMinutes;
exports.teamMemberOffersService = teamMemberOffersService;
exports.isMemberOffOnDate = isMemberOffOnDate;
exports.getNextUpcomingBooking = getNextUpcomingBooking;
exports.buildManualBookingSlotDates = buildManualBookingSlotDates;
const date_fns_1 = require("date-fns");
function toTeamMemberForBooking(m) {
    return {
        id: m.id,
        name: m.name,
        serviceTags: m.serviceTags,
        scheduleTemplate: m.scheduleTemplate,
        offPeriods: m.offPeriods,
    };
}
function eventMatchesEmployeeColumn(event, employee, teamEmployees = []) {
    const colId = String(employee.id || "").trim();
    if (!colId)
        return false;
    const eventProviderId = String(event.providerId ?? "").trim();
    const eventEmployeeId = String(event.employeeId ?? "").trim();
    const eventStylistId = String(event.stylistId ?? "").trim();
    const linked = employee.linkedAuthUid?.trim();
    if (eventStylistId && eventStylistId === colId)
        return true;
    const candidateIds = [eventProviderId, eventEmployeeId].filter(Boolean);
    for (const id of candidateIds) {
        if (id === colId)
            return true;
        if (id.startsWith(`${colId}_`))
            return true;
        if (linked && id === linked)
            return true;
        const sep = id.indexOf("_");
        if (sep > 0 && id.slice(sep + 1) === colId)
            return true;
    }
    if (linked && eventEmployeeId === linked)
        return true;
    const teamIds = new Set(teamEmployees.map((e) => String(e.id || "").trim()).filter(Boolean));
    const colIsSalonRoot = !!eventStylistId && colId === eventStylistId && !colId.startsWith("team_");
    if (colIsSalonRoot) {
        for (const id of candidateIds) {
            if (teamIds.has(id) || id.startsWith("team_"))
                return true;
        }
    }
    if (colId.startsWith("team_") && eventStylistId && !eventProviderId && !eventEmployeeId) {
        return true;
    }
    return false;
}
const DAY_KEYS = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
];
function pad2(n) {
    return String(n).padStart(2, "0");
}
/** YYYY-MM-DD in local calendar */
function localDateKey(d) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function parseScheduleHHMM(s) {
    if (!s || !s.trim())
        return null;
    const t = s.trim();
    // Firestore / profile UI uses "09:00", "18:00" 24h
    const m = t.match(/^(\d{1,2}):(\d{2})$/);
    if (m) {
        const hour = parseInt(m[1], 10);
        const minute = parseInt(m[2], 10);
        if (hour >= 0 && hour < 24 && minute >= 0 && minute < 60) {
            return { hour, minute };
        }
    }
    return null;
}
function toMinutesFromMidnight(h, min) {
    return h * 60 + min;
}
/** Start/end window in minutes from midnight for the member's schedule on `day` */
function getScheduleWindowMinutes(member, day) {
    const key = DAY_KEYS[day.getDay()];
    const tpl = member.scheduleTemplate?.[key];
    if (!tpl?.start || !tpl?.end)
        return null;
    const a = parseScheduleHHMM(tpl.start);
    const b = parseScheduleHHMM(tpl.end);
    if (!a || !b)
        return null;
    const startMin = toMinutesFromMidnight(a.hour, a.minute);
    const endMin = toMinutesFromMidnight(b.hour, b.minute);
    if (endMin <= startMin)
        return null;
    return { startMin, endMin };
}
/** Compare service to stylist.team[].serviceTags (ids, names, or service group) */
function teamMemberOffersService(member, service) {
    const tags = member.serviceTags;
    if (!tags || tags.length === 0)
        return true;
    return tags.some((t) => t === service.id ||
        t === service.name ||
        (!!service.group && t === service.group));
}
function parseIsoDate(s) {
    const m = s.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m)
        return null;
    return {
        y: parseInt(m[1], 10),
        mo: parseInt(m[2], 10),
        d: parseInt(m[3], 10),
    };
}
function dateKeyToTime(key) {
    const p = parseIsoDate(key);
    if (!p)
        return NaN;
    return new Date(p.y, p.mo - 1, p.d).getTime();
}
/** True if `day` falls on a single off day or inside an off range */
function isMemberOffOnDate(member, day) {
    const periods = member.offPeriods;
    if (!periods?.length)
        return false;
    const t = localDateKey(day);
    const tt = dateKeyToTime(t);
    if (Number.isNaN(tt))
        return false;
    for (const p of periods) {
        if ("date" in p && p.date) {
            if (p.date === t)
                return true;
        }
        if ("startDate" in p && "endDate" in p && p.startDate && p.endDate) {
            const a = dateKeyToTime(p.startDate);
            const b = dateKeyToTime(p.endDate);
            if (!Number.isNaN(a) && !Number.isNaN(b) && tt >= a && tt <= b) {
                return true;
            }
        }
    }
    return false;
}
function isCancelledStatus(s) {
    return s === "cancelled_by_user" || s === "cancelled_by_provider";
}
/** Earliest booking that has not ended yet (excludes cancelled). */
function getNextUpcomingBooking(appointments) {
    const now = Date.now();
    const upcoming = appointments.filter((apt) => {
        if (!apt?.start)
            return false;
        if (isCancelledStatus(apt.bookingStatus))
            return false;
        const endMs = apt.end
            ? new Date(apt.end).getTime()
            : new Date(apt.start).getTime();
        return endMs > now;
    });
    upcoming.sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
    return upcoming[0] ?? null;
}
function sameLocalDay(a, b) {
    return (a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate());
}
/**
 * Build candidate start times for manual booking on `day`, stepped by `slotDurationMinutes`,
 * within schedule, excluding off days, and excluding overlaps with existing bookings (+ buffer).
 */
function buildManualBookingSlotDates(params) {
    const { day, member, slotDurationMinutes, bufferMinutes, events, employeeId, } = params;
    if (slotDurationMinutes <= 0)
        return [];
    if (isMemberOffOnDate(member, day))
        return [];
    const win = getScheduleWindowMinutes(member, day);
    if (!win)
        return [];
    const { startMin, endMin } = win;
    const step = 15;
    const busy = events.filter((e) => e.employeeId === employeeId &&
        sameLocalDay(e.start, day) &&
        !isCancelledStatus(e.bookingStatus));
    const out = [];
    for (let t = startMin; t + slotDurationMinutes <= endMin; t += step) {
        const slotStart = new Date(day);
        slotStart.setHours(0, 0, 0, 0);
        slotStart.setHours(Math.floor(t / 60), t % 60, 0, 0);
        const slotEnd = (0, date_fns_1.addMinutes)(slotStart, slotDurationMinutes);
        let clash = false;
        for (const ev of busy) {
            const evEndBuffered = (0, date_fns_1.addMinutes)(ev.end, bufferMinutes);
            if (slotStart < evEndBuffered && slotEnd > ev.start) {
                clash = true;
                break;
            }
        }
        if (!clash)
            out.push(slotStart);
    }
    return out;
}
