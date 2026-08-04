"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveTeamMemberForEmployee = resolveTeamMemberForEmployee;
exports.isMinutesWithinRanges = isMinutesWithinRanges;
exports.scheduleTemplateToWorkingTemplate = scheduleTemplateToWorkingTemplate;
exports.workingWeeklyToScheduleTemplate = workingWeeklyToScheduleTemplate;
exports.buildWorkingHoursMapFromTeam = buildWorkingHoursMapFromTeam;
exports.getAvailabilityRangesForMember = getAvailabilityRangesForMember;
const time_1 = require("../time");
const manualBookingHelpers_1 = require("./manualBookingHelpers");
/** Map grid column employee id → team[] row (admin / linked auth / sole member). */
function resolveTeamMemberForEmployee(employeeId, team, opts) {
    if (!team?.length)
        return null;
    const pick = (m) => {
        if (!m?.id)
            return null;
        return (0, manualBookingHelpers_1.toTeamMemberForBooking)(m);
    };
    const direct = team.find((m) => m.id === employeeId);
    if (direct)
        return pick(direct);
    if (opts?.teamMemberId) {
        const m = team.find((t) => t.id === opts.teamMemberId);
        if (m)
            return pick(m);
    }
    if (opts?.employeeId) {
        const m = team.find((t) => t.id === opts.employeeId);
        if (m)
            return pick(m);
    }
    if (opts?.profileId && employeeId === opts.profileId) {
        const admin = team.find((t) => t.employeeRole === 'admin');
        if (admin)
            return pick(admin);
        const byProfile = team.find((t) => t.id === opts.profileId);
        if (byProfile)
            return pick(byProfile);
        if (team.length === 1)
            return pick(team[0]);
    }
    if (opts?.authUid) {
        const linked = team.find((t) => t.firebaseUid === opts.authUid ||
            t.linkedAuthUid === opts.authUid ||
            t.id === opts.authUid);
        if (linked)
            return pick(linked);
    }
    return null;
}
function isMinutesWithinRanges(timeMins, ranges) {
    if (!ranges.length)
        return false;
    return ranges.some((r) => timeMins >= r.startMins && timeMins <= r.endMins);
}
/** profile.tsx / Firestore team[].scheduleTemplate keys */
const SCHEDULE_DAY_TO_KEY = {
    sunday: 'sun',
    monday: 'mon',
    tuesday: 'tue',
    wednesday: 'wed',
    thursday: 'thu',
    friday: 'fri',
    saturday: 'sat',
};
const KEY_TO_SCHEDULE_DAY = {
    sun: 'sunday',
    mon: 'monday',
    tue: 'tuesday',
    wed: 'wednesday',
    thu: 'thursday',
    fri: 'friday',
    sat: 'saturday',
};
function parseScheduleHHMM(s) {
    if (!s?.trim())
        return null;
    const m = s.trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!m)
        return null;
    const hour = parseInt(m[1], 10);
    const minute = parseInt(m[2], 10);
    if (hour < 0 || hour >= 24 || minute < 0 || minute >= 60)
        return null;
    return hour * 60 + minute;
}
function minutesToHHMM(mins) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
/** Firestore team schedule → weekly ranges used by the calendar grid */
function scheduleTemplateToWorkingTemplate(scheduleTemplate) {
    const weekly = {};
    for (const dk of time_1.DAY_KEYS) {
        weekly[dk] = [];
    }
    if (!scheduleTemplate) {
        return { timezone: 'Asia/Riyadh', weekly, updatedAt: Date.now() };
    }
    for (const [dayName, slot] of Object.entries(scheduleTemplate)) {
        const key = SCHEDULE_DAY_TO_KEY[dayName.toLowerCase()];
        if (!key || !slot?.start || !slot?.end)
            continue;
        const startMins = parseScheduleHHMM(slot.start);
        const endMins = parseScheduleHHMM(slot.end);
        if (startMins == null || endMins == null || endMins <= startMins)
            continue;
        weekly[key] = [{ startMins, endMins }];
    }
    return { timezone: 'Asia/Riyadh', weekly, updatedAt: Date.now() };
}
/** Calendar weekly editor → Firestore scheduleTemplate */
function workingWeeklyToScheduleTemplate(weekly) {
    const out = {};
    for (const dk of time_1.DAY_KEYS) {
        const ranges = weekly[dk];
        if (!ranges?.length)
            continue;
        const r = ranges[0];
        if (r.endMins <= r.startMins)
            continue;
        out[KEY_TO_SCHEDULE_DAY[dk]] = {
            start: minutesToHHMM(r.startMins),
            end: minutesToHHMM(r.endMins),
        };
    }
    return out;
}
function buildWorkingHoursMapFromTeam(team, profileId) {
    const map = new Map();
    for (const member of team) {
        if (!member?.id)
            continue;
        map.set(member.id, scheduleTemplateToWorkingTemplate(member.scheduleTemplate));
    }
    if (profileId && !map.has(profileId)) {
        const admin = team.find((m) => m.employeeRole === 'admin');
        const sole = team.length === 1 ? team[0] : undefined;
        const source = admin ?? sole;
        if (source?.id) {
            const tpl = map.get(source.id);
            if (tpl)
                map.set(profileId, tpl);
        }
    }
    return map;
}
/** Ranges for one calendar day (respects offPeriods on the member). */
function getAvailabilityRangesForMember(member, date) {
    if ((0, manualBookingHelpers_1.isMemberOffOnDate)(member, date))
        return [];
    const template = scheduleTemplateToWorkingTemplate(member.scheduleTemplate);
    const key = time_1.DAY_KEYS[date.getDay()];
    return template.weekly[key] || [];
}
