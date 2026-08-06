import { addMinutes } from "date-fns";
import type { ProviderProfile, ServiceWithDuration } from "../provider/types";
import type { CalendarEvent, Employee } from "../../types/calendar";
import { getBookingEndMs, getBookingStartMs } from "./bookingDateTime";

export function toTeamMemberForBooking(
  m: NonNullable<ProviderProfile["team"]>[number]
): TeamMemberForBooking {
  return {
    id: m.id,
    name: m.name,
    serviceTags: m.serviceTags,
    scheduleTemplate: m.scheduleTemplate,
    offPeriods: m.offPeriods,
  };
}

/**
 * Match a booking/event to a day/week grid column.
 * Handles salon id columns, team_* providerIds, and composite customer-app ids.
 */
export function eventMatchesEmployeeColumn(
  event: CalendarEvent,
  employee: Employee,
  teamEmployees: Employee[] = []
): boolean {
  const colId = String(employee.id || "").trim();
  if (!colId) return false;

  const eventProviderId = String(event.providerId ?? "").trim();
  const eventEmployeeId = String(event.employeeId ?? "").trim();
  const eventStylistId = String(event.stylistId ?? "").trim();
  const linked = employee.linkedAuthUid?.trim();

  if (eventStylistId && eventStylistId === colId) return true;

  const candidateIds = [eventProviderId, eventEmployeeId].filter(Boolean);
  for (const id of candidateIds) {
    if (id === colId) return true;
    if (id.startsWith(`${colId}_`)) return true;
    if (linked && id === linked) return true;
    const sep = id.indexOf("_");
    if (sep > 0 && id.slice(sep + 1) === colId) return true;
  }

  if (linked && eventEmployeeId === linked) return true;

  const teamIds = new Set(
    teamEmployees.map((e) => String(e.id || "").trim()).filter(Boolean)
  );
  const colIsSalonRoot =
    !!eventStylistId && colId === eventStylistId && !colId.startsWith("team_");
  if (colIsSalonRoot) {
    for (const id of candidateIds) {
      if (teamIds.has(id) || id.startsWith("team_")) return true;
    }
  }

  if (colId.startsWith("team_") && eventStylistId && !eventProviderId && !eventEmployeeId) {
    return true;
  }

  return false;
}

/** Subset of stylist.team[] fields needed for manual booking */
export type TeamMemberForBooking = {
  id: string;
  name: string;
  serviceTags?: string[];
  scheduleTemplate?: Record<string, { start: string; end: string }>;
  offPeriods?: Array<
    { date: string } | { startDate: string; endDate: string }
  >;
};

const DAY_KEYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** YYYY-MM-DD in local calendar */
export function localDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function parseScheduleHHMM(s: string): { hour: number; minute: number } | null {
  if (!s || !s.trim()) return null;
  const t = s.trim();
  // Firestore / profile UI uses "09:00", "18:00" 24h
  const m = t.match(/^(\d{1,2}):(\d{2})$/);
  if (m) {
    const hour = parseInt(m[1]!, 10);
    const minute = parseInt(m[2]!, 10);
    if (hour >= 0 && hour < 24 && minute >= 0 && minute < 60) {
      return { hour, minute };
    }
  }
  return null;
}

function toMinutesFromMidnight(h: number, min: number): number {
  return h * 60 + min;
}

/** Start/end window in minutes from midnight for the member's schedule on `day` */
export function getScheduleWindowMinutes(
  member: TeamMemberForBooking,
  day: Date
): { startMin: number; endMin: number } | null {
  const key = DAY_KEYS[day.getDay()];
  const tpl = member.scheduleTemplate?.[key];
  if (!tpl?.start || !tpl?.end) return null;
  const a = parseScheduleHHMM(tpl.start);
  const b = parseScheduleHHMM(tpl.end);
  if (!a || !b) return null;
  const startMin = toMinutesFromMidnight(a.hour, a.minute);
  const endMin = toMinutesFromMidnight(b.hour, b.minute);
  if (endMin <= startMin) return null;
  return { startMin, endMin };
}

/** Compare service to stylist.team[].serviceTags (ids, names, or service group) */
export function teamMemberOffersService(
  member: TeamMemberForBooking,
  service: ServiceWithDuration
): boolean {
  const tags = member.serviceTags;
  if (!tags || tags.length === 0) return true;
  return tags.some(
    (t) =>
      t === service.id ||
      t === service.name ||
      (!!service.group && t === service.group)
  );
}

function parseIsoDate(s: string): { y: number; mo: number; d: number } | null {
  const m = s.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return {
    y: parseInt(m[1]!, 10),
    mo: parseInt(m[2]!, 10),
    d: parseInt(m[3]!, 10),
  };
}

function dateKeyToTime(key: string): number {
  const p = parseIsoDate(key);
  if (!p) return NaN;
  return new Date(p.y, p.mo - 1, p.d).getTime();
}

/** True if `day` falls on a single off day or inside an off range */
export function isMemberOffOnDate(
  member: TeamMemberForBooking,
  day: Date
): boolean {
  const periods = member.offPeriods;
  if (!periods?.length) return false;
  const t = localDateKey(day);
  const tt = dateKeyToTime(t);
  if (Number.isNaN(tt)) return false;

  for (const p of periods) {
    if ("date" in p && p.date) {
      if (p.date === t) return true;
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

export type BookingLike = {
  start: Date;
  end: Date;
  employeeId: string;
  bookingStatus?: string;
};

function isCancelledStatus(s?: string): boolean {
  return s === "cancelled_by_user" || s === "cancelled_by_provider";
}

function isTravelDayLockStatus(s?: string): boolean {
  return s === "pending_travel_approval" || s === "pending_travel_deposit";
}

function isInactiveForNextBooking(s?: string): boolean {
  return (
    isCancelledStatus(s) ||
    s === "completed" ||
    s === "no_show"
  );
}

function resolveBookingEndMs(apt: BookingLike): number {
  return getBookingEndMs(apt.start, apt.end);
}

/** Earliest booking that has not ended yet (excludes cancelled/completed/no_show). */
export function getNextUpcomingBooking<T extends BookingLike>(
  appointments: T[],
  now: Date = new Date()
): T | null {
  const nowMs = now.getTime();
  const upcoming = appointments.filter((apt) => {
    if (!apt?.start) return false;
    if (isInactiveForNextBooking(apt.bookingStatus)) return false;
    const startMs = getBookingStartMs(apt.start);
    const endMs = resolveBookingEndMs(apt);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return false;
    return endMs > nowMs;
  });
  upcoming.sort((a, b) => getBookingStartMs(a.start) - getBookingStartMs(b.start));
  return upcoming[0] ?? null;
}

function sameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * Build candidate start times for manual booking on `day`, stepped by `slotDurationMinutes`,
 * within schedule, excluding off days, and excluding overlaps with existing bookings (+ buffer).
 */
export function buildManualBookingSlotDates(params: {
  day: Date;
  member: TeamMemberForBooking;
  slotDurationMinutes: number;
  bufferMinutes: number;
  events: BookingLike[];
  employeeId: string;
}): Date[] {
  const {
    day,
    member,
    slotDurationMinutes,
    bufferMinutes,
    events,
    employeeId,
  } = params;

  if (slotDurationMinutes <= 0) return [];
  if (isMemberOffOnDate(member, day)) return [];

  const win = getScheduleWindowMinutes(member, day);
  if (!win) return [];

  const { startMin, endMin } = win;
  const step = 15;

  const busy = events.filter(
    (e) =>
      e.employeeId === employeeId &&
      sameLocalDay(e.start, day) &&
      !isCancelledStatus(e.bookingStatus)
  );

  // Pending travel requests lock the entire day — no manual slots.
  if (busy.some((e) => isTravelDayLockStatus(e.bookingStatus))) {
    return [];
  }

  const out: Date[] = [];

  for (let t = startMin; t + slotDurationMinutes <= endMin; t += step) {
    const slotStart = new Date(day);
    slotStart.setHours(0, 0, 0, 0);
    slotStart.setHours(Math.floor(t / 60), t % 60, 0, 0);

    const slotEnd = addMinutes(slotStart, slotDurationMinutes);

    let clash = false;
    for (const ev of busy) {
      const evEndBuffered = addMinutes(ev.end, bufferMinutes);
      if (slotStart < evEndBuffered && slotEnd > ev.start) {
        clash = true;
        break;
      }
    }
    if (!clash) out.push(slotStart);
  }

  return out;
}
