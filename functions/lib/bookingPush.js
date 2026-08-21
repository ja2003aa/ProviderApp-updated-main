"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.shouldNotifySalonForNewBooking = shouldNotifySalonForNewBooking;
exports.formatAppointmentWhen = formatAppointmentWhen;
exports.sendNewBookingPush = sendNewBookingPush;
const firestore_1 = require("firebase-admin/firestore");
const functions = __importStar(require("firebase-functions/v1"));
const luxon_1 = require("luxon");
const chatPush_1 = require("./chatPush");
const BOOKING_PUSH_DEDUP = 'bookingPushDedup';
const SAUDI_TZ = 'Asia/Riyadh';
const BOOKINGS_CHANNEL_ID = 'bookings';
const STYLISTS = 'stylists';
function readBookingSource(booking) {
    return String(booking.bookingSource || booking.source || booking.createdSource || '')
        .trim()
        .toLowerCase();
}
async function resolveSalonAccountId(db, booking) {
    const stylistId = String(booking.stylistId || booking.stylistID || '').trim();
    const providerId = String(booking.providerId || '').trim();
    if (stylistId && !stylistId.startsWith('team_'))
        return stylistId;
    if (providerId && !providerId.startsWith('team_'))
        return providerId;
    const teamMemberId = stylistId.startsWith('team_')
        ? stylistId
        : providerId.startsWith('team_')
            ? providerId
            : '';
    if (!teamMemberId)
        return stylistId || providerId;
    const stylistsSnap = await db.collection(STYLISTS).get();
    for (const docSnap of stylistsSnap.docs) {
        const team = docSnap.data()?.team;
        if (!Array.isArray(team))
            continue;
        const matched = team.some((member) => {
            if (!member || typeof member !== 'object')
                return false;
            const memberId = String(member.id || '').trim();
            return memberId === teamMemberId;
        });
        if (matched)
            return docSnap.id;
    }
    return stylistId || providerId;
}
/**
 * Notify salon staff for client-app bookings, not provider manual entries.
 */
function shouldNotifySalonForNewBooking(booking) {
    const source = readBookingSource(booking);
    if (source === 'provider_manual' || source === 'provider') {
        return false;
    }
    if (source === 'personal_event') {
        return false;
    }
    const orderId = typeof booking.orderId === 'string' ? booking.orderId.trim() : '';
    if (orderId)
        return true;
    const userId = String(booking.userId || '').trim();
    if (!userId)
        return false;
    if (source === 'client' || source === 'customer' || source === 'customer_app') {
        return true;
    }
    const createdBy = String(booking.createdBy || '')
        .trim()
        .toLowerCase();
    if (createdBy === 'client' || createdBy === 'customer') {
        return true;
    }
    const baseTotal = Number(booking.baseTotal ?? 0);
    const basePrice = Number(booking.basePrice ?? 0);
    if (baseTotal > 0 || basePrice > 0)
        return true;
    return true;
}
async function claimBookingPushDedup(db, bookingId) {
    const dedupRef = db.collection(BOOKING_PUSH_DEDUP).doc(bookingId);
    return db.runTransaction(async (tx) => {
        const snap = await tx.get(dedupRef);
        if (snap.exists)
            return false;
        tx.set(dedupRef, {
            createdAt: firestore_1.FieldValue.serverTimestamp(),
        });
        return true;
    });
}
async function resolveClientName(db, booking) {
    const snapshot = typeof booking.clientNameSnapshot === 'string'
        ? booking.clientNameSnapshot.trim()
        : '';
    if (snapshot)
        return snapshot;
    const userId = String(booking.userId || '').trim();
    if (!userId)
        return 'عميلة';
    const userSnap = await db.collection('users').doc(userId).get();
    if (!userSnap.exists)
        return 'عميلة';
    const data = userSnap.data() || {};
    const name = String(data.displayName || data.name || data.fullName || '').trim();
    return name || 'عميلة';
}
const GREGORIAN_MONTHS_AR = [
    'يناير',
    'فبراير',
    'مارس',
    'أبريل',
    'مايو',
    'يونيو',
    'يوليو',
    'أغسطس',
    'سبتمبر',
    'أكتوبر',
    'نوفمبر',
    'ديسمبر',
];
function formatGregorianDateLabel(dt) {
    const month = GREGORIAN_MONTHS_AR[dt.month - 1] || '';
    return `${dt.day} ${month} ${dt.year}`;
}
function formatAppointmentWhen(booking) {
    const dateYmd = String(booking.date || '').slice(0, 10);
    const time = String(booking.time || booking.startTime || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateYmd)) {
        return time || 'موعد جديد';
    }
    const dt = luxon_1.DateTime.fromISO(dateYmd, { zone: SAUDI_TZ });
    const dateLabel = dt.isValid ? formatGregorianDateLabel(dt) : dateYmd;
    return time ? `${dateLabel} • ${time}` : dateLabel;
}
async function sendNewBookingPush(db, bookingId, booking) {
    if (!shouldNotifySalonForNewBooking(booking)) {
        functions.logger.info('[bookingPush] skipped non-client booking', { bookingId });
        return { sent: false, recipientCount: 0, reason: 'skipped_non_client' };
    }
    const stylistId = await resolveSalonAccountId(db, booking);
    if (!stylistId) {
        functions.logger.warn('[bookingPush] missing stylistId', { bookingId });
        return { sent: false, recipientCount: 0, reason: 'missing_stylist' };
    }
    const status = String(booking.bookingStatus || 'confirmed').trim();
    if (status === 'cancelled_by_user' || status === 'cancelled_by_provider') {
        return { sent: false, recipientCount: 0, reason: 'cancelled' };
    }
    const shouldSend = await claimBookingPushDedup(db, bookingId);
    if (!shouldSend) {
        functions.logger.info('[bookingPush] duplicate skipped', { bookingId });
        return { sent: false, recipientCount: 0, reason: 'duplicate' };
    }
    const tokens = await (0, chatPush_1.getSalonPushTokens)(db, stylistId);
    if (!tokens.length) {
        await db.collection(BOOKING_PUSH_DEDUP).doc(bookingId).delete().catch(() => { });
        const lookup = await (0, chatPush_1.debugSalonPushTokenLookup)(db, stylistId);
        functions.logger.info('[bookingPush] no recipient tokens', {
            bookingId,
            stylistId,
            lookup,
        });
        return { sent: false, recipientCount: 0, reason: 'no_tokens' };
    }
    const clientName = await resolveClientName(db, booking);
    const serviceName = String(booking.serviceNameSnapshot || booking.serviceName || 'خدمة').trim() ||
        'خدمة';
    const whenLabel = formatAppointmentWhen(booking);
    await (0, chatPush_1.sendExpoPushMessages)(tokens, {
        title: 'حجز جديد',
        body: `${clientName} — ${serviceName}\n${whenLabel}`,
        channelId: BOOKINGS_CHANNEL_ID,
        data: {
            type: 'new_booking',
            bookingId,
            stylistId,
        },
    });
    functions.logger.info('[bookingPush] sent', {
        bookingId,
        stylistId,
        recipientCount: tokens.length,
    });
    return { sent: true, recipientCount: tokens.length };
}
//# sourceMappingURL=bookingPush.js.map