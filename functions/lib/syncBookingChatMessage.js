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
exports.syncBookingChatMessage = void 0;
const admin = __importStar(require("firebase-admin"));
const firestore_1 = require("firebase-admin/firestore");
const functions = __importStar(require("firebase-functions/v1"));
const chatPush_1 = require("./chatPush");
const BOOKING_CHATS = 'bookingChats';
const OPEN_UNTIL = firestore_1.Timestamp.fromDate(new Date('2099-12-31T23:59:59.000Z'));
function buildClientChatId(stylistId, userId) {
    return `client_${stylistId}_${userId}`;
}
function previewForMessage(type, text) {
    if (type === 'image')
        return 'صورة';
    if (type === 'audio')
        return 'رسالة صوتية';
    return (text || '').slice(0, 120);
}
/**
 * Gen 1 Firestore trigger — Firestore is me-central2 but Cloud Functions Gen2
 * cannot deploy there; Gen1 + us-central1 works (same as recordPromoCodeUsageOnOrderCreate).
 */
exports.syncBookingChatMessage = functions
    .region('us-central1')
    .firestore.document(`${BOOKING_CHATS}/{chatId}/messages/{messageId}`)
    .onCreate(async (snap, context) => {
    const chatId = context.params.chatId;
    const messageId = context.params.messageId;
    const message = snap.data();
    if (!message)
        return;
    const db = admin.firestore();
    const chatSnap = await db.collection(BOOKING_CHATS).doc(chatId).get();
    if (!chatSnap.exists)
        return;
    const chat = chatSnap.data();
    const stylistId = String(chat.stylistId || '');
    const userId = String(chat.userId || '');
    if (!stylistId || !userId)
        return;
    const canonicalId = buildClientChatId(stylistId, userId);
    const relatedSnap = await db
        .collection(BOOKING_CHATS)
        .where('stylistId', '==', stylistId)
        .where('userId', '==', userId)
        .get();
    const batch = db.batch();
    let writes = 0;
    const messagePayload = { ...message };
    delete messagePayload.syncSource;
    for (const docSnap of relatedSnap.docs) {
        const targetId = docSnap.id;
        const targetRef = db.collection(BOOKING_CHATS).doc(targetId).collection('messages').doc(messageId);
        if (targetId === chatId) {
            const sourcePatch = {
                expiresAt: OPEN_UNTIL,
                updatedAt: firestore_1.FieldValue.serverTimestamp(),
                ...(targetId === canonicalId ? {} : { mergedIntoChatId: canonicalId }),
            };
            if (message.senderRole === 'client') {
                sourcePatch.hiddenForAdmin = false;
                sourcePatch.hiddenForUser = false;
            }
            else if (message.senderRole === 'admin') {
                sourcePatch.hiddenForUser = false;
            }
            batch.set(db.collection(BOOKING_CHATS).doc(targetId), sourcePatch, { merge: true });
            writes += 1;
            continue;
        }
        const existing = await targetRef.get();
        if (existing.exists)
            continue;
        batch.set(targetRef, {
            ...messagePayload,
            syncSource: chatId,
        });
        writes += 1;
        const unreadPatch = {
            lastMessageText: previewForMessage(String(message.type || 'text'), message.text || null),
            lastMessageType: message.type || 'text',
            lastMessageAt: message.createdAt || firestore_1.FieldValue.serverTimestamp(),
            lastMessageSenderRole: message.senderRole || null,
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
            expiresAt: OPEN_UNTIL,
            mergedIntoChatId: canonicalId,
        };
        if (message.senderRole === 'client') {
            unreadPatch.unreadForAdmin = firestore_1.FieldValue.increment(1);
            unreadPatch.hiddenForAdmin = false;
            unreadPatch.hiddenForUser = false;
        }
        else if (message.senderRole === 'admin') {
            unreadPatch.unreadForUser = firestore_1.FieldValue.increment(1);
            unreadPatch.hiddenForUser = false;
        }
        batch.set(db.collection(BOOKING_CHATS).doc(targetId), unreadPatch, { merge: true });
        writes += 1;
    }
    if (writes > 0) {
        await batch.commit();
    }
    if (!message.syncSource) {
        const senderRole = message.senderRole === 'admin' ? 'admin' : 'client';
        try {
            await (0, chatPush_1.sendChatPushForMessage)(db, {
                chatId,
                messageId,
                stylistId,
                userId,
                senderRole,
                senderId: typeof message.senderId === 'string' ? message.senderId : null,
                messageType: typeof message.type === 'string' ? message.type : 'text',
                messageText: typeof message.text === 'string' ? message.text : null,
                clientName: typeof chat.clientName === 'string' ? chat.clientName : null,
            });
        }
        catch (error) {
            console.error('[syncBookingChatMessage] push failed', error);
        }
    }
});
//# sourceMappingURL=syncBookingChatMessage.js.map