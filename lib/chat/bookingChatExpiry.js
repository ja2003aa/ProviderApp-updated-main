"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RIYADH_TZ = exports.BOOKING_CHAT_OPEN_UNTIL = exports.BOOKING_CHAT_GRACE_HOURS = void 0;
exports.getBookingAppointmentEndMs = getBookingAppointmentEndMs;
exports.computeBookingChatExpiresAtMs = computeBookingChatExpiresAtMs;
exports.computeBookingChatExpiresAtTimestamp = computeBookingChatExpiresAtTimestamp;
exports.isBookingChatExpired = isBookingChatExpired;
const firestore_1 = require("firebase/firestore");
const saudiTime_1 = require("./saudiTime");
Object.defineProperty(exports, "RIYADH_TZ", { enumerable: true, get: function () { return saudiTime_1.RIYADH_TZ; } });
/** Kept for compatibility; chats no longer expire. */
exports.BOOKING_CHAT_GRACE_HOURS = 24;
/** Far-future expiry so legacy docs/rules that still check expiresAt stay open. */
exports.BOOKING_CHAT_OPEN_UNTIL = new Date('2099-12-31T23:59:59.000Z');
const RIYADH_OFFSET_MS = 3 * 60 * 60 * 1000;
function getBookingAppointmentEndMs(dateYmd, endTimeStr, startTimeStr, durationMinSnapshot = null) {
    if (!dateYmd || !/^\d{4}-\d{2}-\d{2}$/.test(dateYmd))
        return null;
    let endMinutes = (0, saudiTime_1.parseAmPmTimeToMinutes)(endTimeStr || '');
    if (endMinutes === null && startTimeStr) {
        const startMin = (0, saudiTime_1.parseAmPmTimeToMinutes)(startTimeStr);
        const dur = Number(durationMinSnapshot);
        if (startMin !== null && Number.isFinite(dur) && dur > 0) {
            endMinutes = startMin + dur;
        }
    }
    if (endMinutes === null) {
        endMinutes = (0, saudiTime_1.parseAmPmTimeToMinutes)(startTimeStr || '');
    }
    if (endMinutes === null)
        return null;
    const [y, m, d] = dateYmd.split('-').map(Number);
    const endHour = Math.floor(endMinutes / 60);
    const endMin = endMinutes % 60;
    return Date.UTC(y, m - 1, d, endHour, endMin, 0, 0) - RIYADH_OFFSET_MS;
}
function computeBookingChatExpiresAtMs(_dateYmd, _endTimeStr, _startTimeStr, _durationMinSnapshot = null) {
    return exports.BOOKING_CHAT_OPEN_UNTIL.getTime();
}
function computeBookingChatExpiresAtTimestamp(_dateYmd, _endTimeStr, _startTimeStr, _durationMinSnapshot = null) {
    return firestore_1.Timestamp.fromDate(exports.BOOKING_CHAT_OPEN_UNTIL);
}
/** Chats stay open indefinitely between provider and client. */
function isBookingChatExpired(_expiresAt, _nowMs = Date.now()) {
    return false;
}
