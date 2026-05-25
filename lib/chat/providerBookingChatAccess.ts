import type { CalendarEvent } from '../../types/calendar';

const CANCELLED_STATUSES = new Set(['cancelled_by_user', 'cancelled_by_provider']);

const CHAT_OPEN_STATUSES = new Set([
  'confirmed',
  'in_progress',
  'completed',
  'no_show',
  'rescheduled',
]);

/** Firestore `bookings/{id}` used as `bookingChats/{id}` doc id. */
export function getEventBookingChatId(event: CalendarEvent | null | undefined): string | null {
  if (!event) return null;
  const docId = event.bookingDocumentId;
  if (typeof docId === 'string' && docId.length > 0) {
    return docId;
  }
  return null;
}

export function canAdminOpenBookingChat(
  event: CalendarEvent | null | undefined,
  isAdmin: boolean
): boolean {
  if (!isAdmin || !event) return false;
  const bookingId = getEventBookingChatId(event);
  if (!bookingId) return false;
  const status = event.bookingStatus || 'confirmed';
  if (CANCELLED_STATUSES.has(status)) return false;
  return CHAT_OPEN_STATUSES.has(status);
}

export function bookingChatPath(bookingId: string): string {
  return `/chat/${encodeURIComponent(bookingId)}`;
}
