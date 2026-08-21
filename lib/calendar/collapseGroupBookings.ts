import type { BookingStatus, CalendarEvent } from '../../types/calendar';
import { isPersonalEvent } from './personalEvent';

const STATUS_RANK: Record<string, number> = {
  in_progress: 6,
  pending_travel_approval: 5,
  pending_travel_deposit: 4,
  confirmed: 3,
  completed: 2,
  no_show: 1,
  cancelled_by_user: 0,
  cancelled_by_provider: 0,
};

function localDayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function serviceKey(event: CalendarEvent): string {
  return String(event.serviceName || event.type || event.title || '')
    .replace(/\s+/g, ' ')
    .trim();
}

function clientKey(event: CalendarEvent): string {
  return String(event.clientId || event.clientName || '').trim();
}

function groupBookingKey(event: CalendarEvent): string | null {
  const orderId = String(event.orderFirestoreId || '').trim();
  const client = clientKey(event);
  if (!orderId || !client) return null;
  return `${orderId}|${client}|${localDayKey(new Date(event.start))}|${serviceKey(event)}`;
}

function statusRank(status?: BookingStatus | string | null): number {
  if (!status) return 0;
  return STATUS_RANK[status] ?? 0;
}

function pickCanonical(group: CalendarEvent[]): CalendarEvent {
  return [...group].sort((a, b) => {
    const statusDiff = statusRank(b.bookingStatus) - statusRank(a.bookingStatus);
    if (statusDiff !== 0) return statusDiff;
    return new Date(a.start).getTime() - new Date(b.start).getTime();
  })[0];
}

function mergeGroupEvents(group: CalendarEvent[]): CalendarEvent {
  const canonical = pickCanonical(group);
  const starts = group.map((event) => new Date(event.start).getTime());
  const ends = group.map((event) => new Date(event.end).getTime());
  const people = Math.max(
    group.length,
    ...group.map((event) => Math.max(1, Number(event.numberOfPeople) || 1))
  );

  return {
    ...canonical,
    start: new Date(Math.min(...starts)),
    end: new Date(Math.max(...ends)),
    numberOfPeople: people,
  };
}

/**
 * Group home/party bookings are stored as one Firestore booking per person.
 * Collapse same-order, same-client, same-day, same-service rows into one calendar card.
 */
export function collapseGroupBookings(events: CalendarEvent[]): CalendarEvent[] {
  const ungrouped: CalendarEvent[] = [];
  const groups = new Map<string, CalendarEvent[]>();

  for (const event of events) {
    if (isPersonalEvent(event)) {
      ungrouped.push(event);
      continue;
    }
    const key = groupBookingKey(event);
    if (!key) {
      ungrouped.push(event);
      continue;
    }
    const list = groups.get(key) ?? [];
    list.push(event);
    groups.set(key, list);
  }

  const collapsed = [...ungrouped];
  for (const list of groups.values()) {
    collapsed.push(list.length === 1 ? list[0] : mergeGroupEvents(list));
  }

  return collapsed.sort((a, b) => a.start.getTime() - b.start.getTime());
}
