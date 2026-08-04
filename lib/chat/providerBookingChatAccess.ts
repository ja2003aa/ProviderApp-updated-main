import type { Router } from 'expo-router';
import type { CalendarEvent } from '../../types/calendar';
import {
  buildClientChatId,
  ensureBookingChatForBooking,
  ensureClientSalonChat,
  resolveChatDocumentId,
} from './bookingChatService';

/** Firestore bookingChats doc id (one per client per salon). */
export function getEventBookingChatId(
  event: CalendarEvent | null | undefined,
  stylistId?: string | null
): string | null {
  if (!event) return null;
  if (stylistId && event.clientId) {
    return buildClientChatId(stylistId, event.clientId);
  }
  const docId = event.bookingDocumentId;
  if (typeof docId === 'string' && docId.length > 0) {
    return docId;
  }
  return null;
}

/**
 * Chat is open for any app booking linked to a Firestore booking doc.
 * No status / confirmation gate — pending, confirmed, completed, etc. all allowed.
 */
export function canAdminOpenBookingChat(
  event: CalendarEvent | null | undefined,
  isAdmin: boolean
): boolean {
  if (!isAdmin || !event) return false;
  return !!event.clientId;
}

export function bookingChatPath(chatId: string): string {
  return `/chat/${encodeURIComponent(chatId)}`;
}

export async function openBookingChatForBooking(
  router: Pick<Router, 'push'>,
  params: {
    bookingId: string;
    userId: string;
    stylistId: string;
    clientName?: string;
    booking?: Record<string, unknown>;
  }
) {
  const chatId = await ensureBookingChatForBooking(
    params.bookingId,
    params.booking ?? {
      userId: params.userId,
      stylistId: params.stylistId,
      clientNameSnapshot: params.clientName,
    },
    { name: params.clientName }
  );
  router.push(bookingChatPath(chatId) as never);
}

export async function openBookingChatFromEvent(
  router: Pick<Router, 'push'>,
  event: CalendarEvent,
  stylistId: string
) {
  if (!event.clientId) {
    throw new Error('بيانات العميلة غير مكتملة لفتح المحادثة');
  }

  const bookingId = event.bookingDocumentId;
  if (bookingId) {
    await openBookingChatForBooking(router, {
      bookingId,
      userId: event.clientId,
      stylistId,
      clientName: event.clientName,
      booking: {
        userId: event.clientId,
        stylistId,
        clientNameSnapshot: event.clientName,
        date: event.start ? new Date(event.start).toISOString().slice(0, 10) : null,
        startTime: event.start ? new Date(event.start).toTimeString().slice(0, 5) : null,
        endTime: event.end ? new Date(event.end).toTimeString().slice(0, 5) : null,
        serviceNameSnapshot: event.serviceName || event.title,
      },
    });
    return;
  }

  const chatId = await ensureClientSalonChat(stylistId, event.clientId, {
    name: event.clientName,
  });
  router.push(bookingChatPath(chatId) as never);
}

export async function resolveBookingChatPath(idOrBookingId: string): Promise<string> {
  const chatId = await resolveChatDocumentId(idOrBookingId);
  return bookingChatPath(chatId);
}
