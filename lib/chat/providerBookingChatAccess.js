"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bookingChatPath = exports.canAdminOpenBookingChat = exports.getEventBookingChatId = void 0;
/** Firestore `bookings/{id}` used as `bookingChats/{id}` doc id. */
function getEventBookingChatId(event) {
    if (!event)
        return null;
    const docId = event.bookingDocumentId;
    if (typeof docId === 'string' && docId.length > 0) {
        return docId;
    }
    return null;
}
exports.getEventBookingChatId = getEventBookingChatId;
/**
 * Chat is open for any app booking linked to a Firestore booking doc.
 * No status / confirmation gate — pending, confirmed, completed, etc. all allowed.
 */
function canAdminOpenBookingChat(event, isAdmin) {
    if (!isAdmin || !event)
        return false;
    return !!getEventBookingChatId(event);
}
exports.canAdminOpenBookingChat = canAdminOpenBookingChat;
function bookingChatPath(bookingId) {
    return `/chat/${encodeURIComponent(bookingId)}`;
}
exports.bookingChatPath = bookingChatPath;
