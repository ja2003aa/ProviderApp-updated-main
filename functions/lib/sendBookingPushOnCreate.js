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
exports.sendBookingPushOnOrderLink = exports.sendBookingPushOnCreate = void 0;
const admin = __importStar(require("firebase-admin"));
const functions = __importStar(require("firebase-functions/v1"));
const bookingPush_1 = require("./bookingPush");
async function handleBookingPush(bookingId, booking) {
    if (!booking)
        return;
    const db = admin.firestore();
    try {
        const result = await (0, bookingPush_1.sendNewBookingPush)(db, bookingId, booking);
        console.log('[sendBookingPushOnCreate] done', { bookingId, ...result });
    }
    catch (error) {
        console.error('[sendBookingPushOnCreate] failed', { bookingId, error });
    }
}
exports.sendBookingPushOnCreate = functions.firestore
    .document('bookings/{bookingId}')
    .onCreate(async (snap, context) => {
    await handleBookingPush(context.params.bookingId, snap.data());
});
exports.sendBookingPushOnOrderLink = functions.firestore
    .document('bookings/{bookingId}')
    .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();
    if (!after)
        return;
    const beforeOrderId = String(before?.orderId || '').trim();
    const afterOrderId = String(after.orderId || '').trim();
    if (!afterOrderId || beforeOrderId === afterOrderId)
        return;
    await handleBookingPush(context.params.bookingId, after);
});
//# sourceMappingURL=sendBookingPushOnCreate.js.map