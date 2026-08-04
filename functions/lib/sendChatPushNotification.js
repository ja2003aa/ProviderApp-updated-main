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
exports.sendChatPushNotification = void 0;
const admin = __importStar(require("firebase-admin"));
const https_1 = require("firebase-functions/v2/https");
const chatPush_1 = require("./chatPush");
const BOOKING_CHATS = 'bookingChats';
exports.sendChatPushNotification = (0, https_1.onCall)({ region: 'us-central1' }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'يجب تسجيل الدخول');
    }
    const data = (request.data || {});
    const bookingId = String(data.bookingId || '').trim();
    const senderRole = data.senderRole;
    const messageId = String(data.messageId || '').trim();
    if (!bookingId || !senderRole || !messageId) {
        throw new https_1.HttpsError('invalid-argument', 'bookingId و senderRole و messageId مطلوبة');
    }
    if (senderRole !== 'client' && senderRole !== 'admin') {
        throw new https_1.HttpsError('invalid-argument', 'senderRole غير صالح');
    }
    const db = admin.firestore();
    const chatSnap = await db.collection(BOOKING_CHATS).doc(bookingId).get();
    if (!chatSnap.exists) {
        throw new https_1.HttpsError('not-found', 'المحادثة غير موجودة');
    }
    const chat = chatSnap.data();
    const stylistId = String(chat.stylistId || '');
    const userId = String(chat.userId || '');
    if (!stylistId || !userId) {
        throw new https_1.HttpsError('failed-precondition', 'بيانات المحادثة غير مكتملة');
    }
    const uid = request.auth.uid;
    const isClient = uid === userId;
    const isStaff = await (0, chatPush_1.isSalonStaffForStylist)(db, uid, stylistId);
    if (!isClient && !isStaff) {
        throw new https_1.HttpsError('permission-denied', 'غير مصرح');
    }
    const senderId = String(data.senderId || uid);
    if (senderRole === 'client' && senderId !== userId) {
        throw new https_1.HttpsError('permission-denied', 'مرسل غير صالح');
    }
    if (senderRole === 'admin' && senderId !== uid && !isStaff) {
        throw new https_1.HttpsError('permission-denied', 'مرسل غير صالح');
    }
    const result = await (0, chatPush_1.sendChatPushForMessage)(db, {
        chatId: bookingId,
        messageId,
        stylistId,
        userId,
        senderRole,
        senderId,
        messageType: data.messageType ?? chat.lastMessageType ?? 'text',
        messageText: data.messageText ??
            (typeof chat.lastMessageText === 'string' ? chat.lastMessageText : null),
        clientName: typeof chat.clientName === 'string' ? chat.clientName : null,
    });
    return result;
});
//# sourceMappingURL=sendChatPushNotification.js.map