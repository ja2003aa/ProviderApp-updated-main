import type { DayKey } from '../time';
import { DAY_KEYS } from '../time';
import type { TimeRange, WorkingTemplate } from '../availability';
import {
  isMemberOffOnDate,
  toTeamMemberForBooking,
  type TeamMemberForBooking,
} from './manualBookingHelpers';

export type ScheduleTemplateDay = { start: string; end: string };

export type TeamMemberLike = {
  id?: string;
  name?: string;
  employeeRole?: string;
  firebaseUid?: string;
  linkedAuthUid?: string;
  scheduleTemplate?: Record<string, ScheduleTemplateDay>;
  offPeriods?: TeamMemberForBooking['offPeriods'];
  serviceTags?: string[];
};

export type ResolveTeamMemberOptions = {
  profileId?: string;
  authUid?: string;
  teamMemberId?: string;
  employeeId?: string;
};

/** Map grid column employee id → team[] row (admin / linked auth / sole member). */
export function resolveTeamMemberForEmployee(
  employeeId: string,
  team: TeamMemberLike[] | undefined,
  opts?: ResolveTeamMemberOptions
): TeamMemberForBooking | null {
  if (!team?.length) return null;

  const pick = (m: TeamMemberLike | undefined): TeamMemberForBooking | null => {
    if (!m?.id) return null;
    return toTeamMemberForBooking(
      m as NonNullable<Parameters<typeof toTeamMemberForBooking>[0]>
    );
  };

  const direct = team.find((m) => m.id === employeeId);
  if (direct) return pick(direct);

  if (opts?.teamMemberId) {
    const m = team.find((t) => t.id === opts.teamMemberId);
    if (m) return pick(m);
  }

  if (opts?.employeeId) {
    const m = team.find((t) => t.id === opts.employeeId);
    if (m) return pick(m);
  }

  if (opts?.profileId && employeeId === opts.profileId) {
    const admin = team.find((t) => t.employeeRole === 'admin');
    if (admin) return pick(admin);
    const byProfile = team.find((t) => t.id === opts.profileId);
    if (byProfile) return pick(byProfile);
    if (team.length === 1) return pick(team[0]);
  }

  if (opts?.authUid) {
    const linked = team.find(
      (t) =>
        t.firebaseUid === opts.authUid ||
        t.linkedAuthUid === opts.authUid ||
        t.id === opts.authUid
    );
    if (linked) return pick(linked);
  }

  return null;
}

/** Hour-grid / booking start: end time is exclusive (schedule 9–17 → last start is 16:00). */
export function isSlotStartWithinRanges(
  timeMins: number,
  ranges: TimeRange[]
): boolean {
  if (!ranges.length) return false;
  return ranges.some(
    (r) => timeMins >= r.startMins && timeMins < r.endMins
  );
}

/** Booking end may equal schedule end (e.g. 16:00–17:00 when closing at 17:00). */
export function isAppointmentEndWithinRanges(
  timeMins: number,
  ranges: TimeRange[]
): boolean {
  if (!ranges.length) return false;
  return ranges.some(
    (r) => timeMins > r.startMins && timeMins <= r.endMins
  );
}

/** @deprecated Use isSlotStartWithinRanges or isAppointmentEndWithinRanges */
export function isMinutesWithinRanges(
  timeMins: number,
  ranges: TimeRange[]
): boolean {
  return isSlotStartWithinRanges(timeMins, ranges);
}

/** profile.tsx / Firestore team[].scheduleTemplate keys */
const SCHEDULE_DAY_TO_KEY: Record<string, DayKey> = {
  sunday: 'sun',
  monday: 'mon',
  tuesday: 'tue',
  wednesday: 'wed',
  thursday: 'thu',
  friday: 'fri',
  saturday: 'sat',
};

const KEY_TO_SCHEDULE_DAY: Record<DayKey, string> = {
  sun: 'sunday',
  mon: 'monday',
  tue: 'tuesday',
  wed: 'wednesday',
  thu: 'thursday',
  fri: 'friday',
  sat: 'saturday',
};

function parseScheduleHHMM(s: string): number | null {
  if (!s?.trim()) return null;
  const m = s.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const hour = parseInt(m[1]!, 10);
  const minute = parseInt(m[2]!, 10);
  if (hour < 0 || hour >= 24 || minute < 0 || minute >= 60) return null;
  return hour * 60 + minute;
}

function minutesToHHMM(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Firestore team schedule → weekly ranges used by the calendar grid */
export function scheduleTemplateToWorkingTemplate(
  scheduleTemplate?: Record<string, ScheduleTemplateDay>
): WorkingTemplate {
  const weekly = {} as Record<DayKey, TimeRange[]>;
  for (const dk of DAY_KEYS) {
    weekly[dk] = [];
  }

  if (!scheduleTemplate) {
    return { timezone: 'Asia/Riyadh', weekly, updatedAt: Date.now() };
  }

  for (const [dayName, slot] of Object.entries(scheduleTemplate)) {
    const key = SCHEDULE_DAY_TO_KEY[dayName.toLowerCase()];
    if (!key || !slot?.start || !slot?.end) continue;
    const startMins = parseScheduleHHMM(slot.start);
    const endMins = parseScheduleHHMM(slot.end);
    if (startMins == null || endMins == null || endMins <= startMins) continue;
    weekly[key] = [{ startMins, endMins }];
  }

  return { timezone: 'Asia/Riyadh', weekly, updatedAt: Date.now() };
}

/** Calendar weekly editor → Firestore scheduleTemplate */
export function workingWeeklyToScheduleTemplate(
  weekly: Record<DayKey, TimeRange[]>
): Record<string, ScheduleTemplateDay> {
  const out: Record<string, ScheduleTemplateDay> = {};
  for (const dk of DAY_KEYS) {
    const ranges = weekly[dk];
    if (!ranges?.length) continue;
    const r = ranges[0]!;
    if (r.endMins <= r.startMins) continue;
    out[KEY_TO_SCHEDULE_DAY[dk]] = {
      start: minutesToHHMM(r.startMins),
      end: minutesToHHMM(r.endMins),
    };
  }
  return out;
}

export function buildWorkingHoursMapFromTeam(
  team: TeamMemberLike[],
  profileId?: string
): Map<string, WorkingTemplate> {
  const map = new Map<string, WorkingTemplate>();
  for (const member of team) {
    if (!member?.id) continue;
    map.set(
      member.id,
      scheduleTemplateToWorkingTemplate(member.scheduleTemplate)
    );
  }
  if (profileId && !map.has(profileId)) {
    const admin = team.find((m) => m.employeeRole === 'admin');
    const sole = team.length === 1 ? team[0] : undefined;
    const source = admin ?? sole;
    if (source?.id) {
      const tpl = map.get(source.id);
      if (tpl) map.set(profileId, tpl);
    }
  }
  return map;
}

/** Ranges for one calendar day (respects offPeriods on the member). */
export function getAvailabilityRangesForMember(
  member: TeamMemberForBooking,
  date: Date
): TimeRange[] {
  if (isMemberOffOnDate(member, date)) return [];
  const template = scheduleTemplateToWorkingTemplate(member.scheduleTemplate);
  const key = DAY_KEYS[date.getDay()];
  return template.weekly[key] || [];
}
