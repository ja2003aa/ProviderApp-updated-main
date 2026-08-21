import { formatGregorianDateLong } from '../utils';
import type { CalendarEvent } from '../../types/calendar';
import { scheduleEventBarShell } from './scheduleEventBar';

import {
  PERSONAL_EVENT_SERVICE_ID,
  PERSONAL_EVENT_SOURCE,
} from './personalEventConstants';

export { PERSONAL_EVENT_SERVICE_ID, PERSONAL_EVENT_SOURCE };

export type PersonalEventColorOption = {
  id: string;
  label: string;
  background: string;
  border: string;
};

/**
 * Personal-event palette — spectral order (red → violet → neutral gray).
 * Hues are distinct from booking status colors (confirmed/in_progress/completed/no_show).
 * @see lib/calendar/bookingStatusColors.ts
 */
export const PERSONAL_EVENT_COLOR_OPTIONS: PersonalEventColorOption[] = [
  { id: 'coral', label: 'مرجاني', background: '#FADED8', border: '#C46868' },
  { id: 'rose', label: 'وردي', background: '#F5E6EA', border: '#C97B8A' },
  { id: 'peach', label: 'خوخي', background: '#FAE8DC', border: '#D49A6C' },
  { id: 'sand', label: 'رملي', background: '#F5ECD8', border: '#C4A574' },
  { id: 'honey', label: 'ذهبي فاتح', background: '#FCF0D4', border: '#C9AD62' },
  { id: 'lemon', label: 'ليموني', background: '#F9F3D6', border: '#BFB066' },
  { id: 'sage', label: 'زيتوني', background: '#E5F0D8', border: '#7FA868' },
  { id: 'mint', label: 'نعناع', background: '#E3F5EC', border: '#6BAF8D' },
  { id: 'teal', label: 'تركواز', background: '#D5EDE8', border: '#3D9A8B' },
  { id: 'aqua', label: 'فيروزي', background: '#D8F0F0', border: '#4A9EAE' },
  { id: 'denim', label: 'أزرق', background: '#E4EBF5', border: '#5B7CAB' },
  { id: 'periwinkle', label: 'بنفسجي مزرق', background: '#E0E4F8', border: '#6878B0' },
  { id: 'lavender', label: 'بنفسجي فاتح', background: '#E8E4F3', border: '#7B6BA8' },
  { id: 'violet', label: 'بنفسجي', background: '#E4DFF2', border: '#8670B5' },
  { id: 'plum', label: 'عنّابي', background: '#EDE4ED', border: '#9B7B9E' },
  { id: 'slate', label: 'رمادي', background: '#E2E4E8', border: '#9AA0A8' },
];

export const DEFAULT_PERSONAL_EVENT_COLOR =
  PERSONAL_EVENT_COLOR_OPTIONS.find((o) => o.id === 'slate') ??
  PERSONAL_EVENT_COLOR_OPTIONS[PERSONAL_EVENT_COLOR_OPTIONS.length - 1];

/** @deprecated use resolvePersonalEventColorOption */
export const PERSONAL_EVENT_COLORS = {
  background: DEFAULT_PERSONAL_EVENT_COLOR.background,
  text: '#4A4F57',
  border: DEFAULT_PERSONAL_EVENT_COLOR.border,
};

export function resolvePersonalEventColorOption(
  color?: string | null
): PersonalEventColorOption {
  const raw = String(color || '').trim();
  if (!raw) return DEFAULT_PERSONAL_EVENT_COLOR;

  const upper = raw.toUpperCase();
  const byBackground = PERSONAL_EVENT_COLOR_OPTIONS.find(
    (o) => o.background.toUpperCase() === upper
  );
  if (byBackground) return byBackground;

  const byId = PERSONAL_EVENT_COLOR_OPTIONS.find((o) => o.id === raw);
  if (byId) return byId;

  return DEFAULT_PERSONAL_EVENT_COLOR;
}

export function getPersonalEventBarShell(
  event?: Partial<CalendarEvent> | null
) {
  const option = resolvePersonalEventColorOption(
    event?.personalEventColor ?? event?.color
  );
  return {
    ...scheduleEventBarShell,
    backgroundColor: option.background,
    borderLeftWidth: 2,
    borderLeftColor: option.border,
  };
}
export function isPersonalEvent(
  event: Partial<CalendarEvent> & { bookingSource?: string; serviceID?: string }
): boolean {
  if (event.isPersonalEvent) return true;
  const source = String(event.bookingSource || '').trim().toLowerCase();
  if (source === PERSONAL_EVENT_SOURCE) return true;
  const type = String(event.type || '').trim();
  if (type === PERSONAL_EVENT_SERVICE_ID) return true;
  return false;
}

export function getEventScheduleBarShell(event: CalendarEvent) {
  return isPersonalEvent(event)
    ? getPersonalEventBarShell(event)
    : undefined;
}

export function getPersonalEventDisplayTitle(event: CalendarEvent): string {
  const title = event.personalEventTitle || event.title || 'حدث شخصي';
  const person = event.personalEventPerson?.trim();
  if (person) return `${person} — ${title}`;
  return title;
}

/** Same label format as booking bars in day/week grid (`client - service`) */
export function formatScheduleGridEventLabel(event: CalendarEvent): string {
  if (isPersonalEvent(event)) {
    const title = event.personalEventTitle || event.title || 'حدث شخصي';
    const person = event.personalEventPerson?.trim();
    if (person) return `${person} - ${title}`;
    return title;
  }

  const peopleSuffix =
    event.numberOfPeople && event.numberOfPeople > 1 ? ` (${event.numberOfPeople})` : '';
  const travelPrefix =
    event.bookingStatus === 'pending_travel_approval'
      ? 'سفر · '
      : event.bookingStatus === 'pending_travel_deposit'
        ? 'عربون · '
        : '';
  const serviceLabel = (event.serviceName || event.title || '').trim();
  const clientName = (event.clientName || '').trim();
  if (clientName && serviceLabel && serviceLabel !== clientName) {
    return `${travelPrefix}${clientName} - ${serviceLabel}${peopleSuffix}`;
  }
  return `${travelPrefix}${clientName || serviceLabel || 'موعد'}${peopleSuffix}`;
}

export function isCalendarBlockingStatus(status?: string | null): boolean {
  return status !== 'cancelled_by_user' && status !== 'cancelled_by_provider';
}

export function intervalsOverlap(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date
): boolean {
  return aStart < bEnd && aEnd > bStart;
}

export type SchedulingConflictResult = {
  conflict: boolean;
  reason?: string;
};

function sameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function findSchedulingConflict(
  start: Date,
  end: Date,
  employeeId: string,
  events: CalendarEvent[],
  excludeEventId?: string
): SchedulingConflictResult {
  if (end.getTime() <= start.getTime()) {
    return { conflict: true, reason: 'وقت النهاية يجب أن يكون بعد وقت البداية' };
  }

  const empId = String(employeeId || '').trim();
  for (const ev of events) {
    if (excludeEventId && ev.id === excludeEventId) continue;
    if (String(ev.employeeId || '').trim() !== empId) continue;
    if (!isCalendarBlockingStatus(ev.bookingStatus)) continue;

    const evStart = new Date(ev.start);
    const evEnd = new Date(ev.end);

    // Pending travel requests lock the entire day for that employee.
    if (
      (ev.bookingStatus === 'pending_travel_approval' ||
        ev.bookingStatus === 'pending_travel_deposit') &&
      sameLocalDay(evStart, start)
    ) {
      return { conflict: true, reason: 'اليوم مقفول بسبب طلب سفر معلّق' };
    }

    if (!intervalsOverlap(start, end, evStart, evEnd)) continue;

    if (isPersonalEvent(ev)) {
      return { conflict: true, reason: 'يتعارض مع حدث شخصي آخر في نفس الوقت' };
    }
    return { conflict: true, reason: 'يتعارض مع حجز عميلة في نفس الوقت' };
  }

  return { conflict: false };
}

function formatArabicTime(d: Date): string {
  const h = d.getHours();
  const m = d.getMinutes();
  const period = h >= 12 ? 'م' : 'ص';
  const displayH = h % 12 === 0 ? 12 : h % 12;
  if (m === 0) return `${displayH} ${period}`;
  return `${displayH}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatPersonalEventDate(d: Date): string {
  return formatGregorianDateLong(d);
}

export function formatPersonalEventTimeRange(start: Date, end: Date): string {
  return `${formatArabicTime(start)} إلى ${formatArabicTime(end)}`;
}

export function buildPersonalEventWhatsAppMessage(params: {
  artistName: string;
  eventTitle: string;
  placeName?: string;
  personName: string;
  start: Date;
  end: Date;
  salonName?: string;
}): string {
  const salonLine = params.salonName?.trim()
    ? `الصالون: ${params.salonName.trim()}\n`
    : '';
  const placeLine = params.placeName?.trim()
    ? `المكان: ${params.placeName.trim()}\n`
    : '';
  const personLine = params.personName.trim()
    ? `مع: ${params.personName.trim()}\n`
    : '';

  return (
    `السلام عليكم ورحمة الله وبركاته،\n\n` +
    `يسرّني تأكيد التفاصيل التالية:\n\n` +
    `الخبيرة: ${params.artistName.trim()}\n` +
    salonLine +
    `الحدث: ${params.eventTitle.trim()}\n` +
    placeLine +
    personLine +
    `التاريخ: ${formatPersonalEventDate(params.start)}\n` +
    `الوقت: ${formatPersonalEventTimeRange(params.start, params.end)}\n\n` +
    `مع أطيب التحيات،\n` +
    `${params.artistName.trim()}`
  );
}

export function buildPersonalEventWhatsAppUrl(message: string): string {
  return `whatsapp://send?text=${encodeURIComponent(message)}`;
}
