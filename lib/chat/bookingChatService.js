"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isBookingChatExpired = exports.TYPING_STALE_MS = exports.MAX_AUDIO_MS = exports.MAX_IMAGE_BYTES = exports.MAX_CHAT_TEXT_LENGTH = exports.BOOKING_CHATS_COLLECTION = void 0;
exports.ensureBookingChatForBooking = ensureBookingChatForBooking;
exports.subscribeBookingChat = subscribeBookingChat;
exports.subscribeBookingMessages = subscribeBookingMessages;
exports.subscribeSalonBookingChats = subscribeSalonBookingChats;
exports.assertCanSendMessage = assertCanSendMessage;
exports.sendTextMessage = sendTextMessage;
exports.uploadChatMedia = uploadChatMedia;
exports.sendImageMessage = sendImageMessage;
exports.sendAudioMessage = sendAudioMessage;
exports.setTypingState = setTypingState;
exports.clearTypingState = clearTypingState;
exports.isOtherPartyTyping = isOtherPartyTyping;
exports.markMessagesRead = markMessagesRead;
exports.getMessageReceiptStatus = getMessageReceiptStatus;
const firestore_1 = require("firebase/firestore");
const storage_1 = require("firebase/storage");
const functions_1 = require("firebase/functions");
const firebase_1 = require("../firebase");
const bookingChatExpiry_1 = require("./bookingChatExpiry");
Object.defineProperty(exports, "isBookingChatExpired", { enumerable: true, get: function () { return bookingChatExpiry_1.isBookingChatExpired; } });
exports.BOOKING_CHATS_COLLECTION = 'bookingChats';
exports.MAX_CHAT_TEXT_LENGTH = 4000;
exports.MAX_IMAGE_BYTES = 10 * 1024 * 1024;
exports.MAX_AUDIO_MS = 120000;
exports.TYPING_STALE_MS = 5000;
const bookingChatRef = (bookingId) => (0, firestore_1.doc)(firebase_1.db, exports.BOOKING_CHATS_COLLECTION, bookingId);
const messagesCol = (bookingId) => (0, firestore_1.collection)(firebase_1.db, exports.BOOKING_CHATS_COLLECTION, bookingId, 'messages');
async function findSalonAdminUserId(stylistId) {
    const usersRef = (0, firestore_1.collection)(firebase_1.db, 'users');
    const snap = await (0, firestore_1.getDocs)((0, firestore_1.query)(usersRef, (0, firestore_1.where)('stylistId', '==', stylistId), (0, firestore_1.where)('employeeRole', '==', 'admin'), (0, firestore_1.limit)(1)));
    if (!snap.empty)
        return snap.docs[0].id;
    const snap2 = await (0, firestore_1.getDocs)((0, firestore_1.query)(usersRef, (0, firestore_1.where)('stylistId', '==', stylistId), (0, firestore_1.where)('role', '==', 'admin'), (0, firestore_1.limit)(1)));
    return snap2.empty ? null : snap2.docs[0].id;
}
function previewForMessage(type, text) {
    if (type === 'image')
        return 'صورة';
    if (type === 'audio')
        return 'رسالة صوتية';
    return (text || '').slice(0, 120);
}
async function ensureBookingChatForBooking(bookingId, booking, clientProfile) {
    if (!bookingId || !booking?.userId || !booking?.stylistId) {
        throw new Error('بيانات الحجز غير مكتملة');
    }
    const expiresAt = (0, bookingChatExpiry_1.computeBookingChatExpiresAtTimestamp)(booking.date, booking.endTime, booking.startTime, booking.durationMinSnapshot ?? null);
    const adminUserId = await findSalonAdminUserId(booking.stylistId);
    const chatRef = bookingChatRef(bookingId);
    const existing = await (0, firestore_1.getDoc)(chatRef);
    const payload = {
        bookingId,
        userId: booking.userId,
        stylistId: booking.stylistId,
        orderId: booking.orderId || null,
        adminUserId,
        clientName: clientProfile?.name || booking.clientNameSnapshot || 'عميلة',
        salonName: booking.stylistNameSnapshot || null,
        serviceName: booking.serviceNameSnapshot || null,
        bookingDate: booking.date || null,
        bookingStartTime: booking.startTime || null,
        bookingEndTime: booking.endTime || null,
        expiresAt,
        hiddenForUser: false,
        retainedForAdmin: true,
        updatedAt: (0, firestore_1.serverTimestamp)(),
    };
    if (!existing.exists()) {
        await (0, firestore_1.setDoc)(chatRef, {
            ...payload,
            lastMessageText: null,
            lastMessageType: null,
            lastMessageAt: (0, firestore_1.serverTimestamp)(),
            lastMessageSenderRole: null,
            unreadForUser: 0,
            unreadForAdmin: 0,
            typingRole: null,
            typingUpdatedAt: null,
            createdAt: (0, firestore_1.serverTimestamp)(),
        });
    }
    else {
        await (0, firestore_1.updateDoc)(chatRef, payload);
    }
    return bookingId;
}
function subscribeBookingChat(bookingId, onData, onError) {
    return (0, firestore_1.onSnapshot)(bookingChatRef(bookingId), (snap) => onData(snap.exists() ? { id: snap.id, ...snap.data() } : null), onError);
}
function subscribeBookingMessages(bookingId, onData, onError) {
    const q = (0, firestore_1.query)(messagesCol(bookingId), (0, firestore_1.orderBy)('createdAt', 'asc'));
    return (0, firestore_1.onSnapshot)(q, (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), onError);
}
function subscribeSalonBookingChats(stylistId, onData, onError) {
    const q = (0, firestore_1.query)((0, firestore_1.collection)(firebase_1.db, exports.BOOKING_CHATS_COLLECTION), (0, firestore_1.where)('stylistId', '==', stylistId), (0, firestore_1.orderBy)('lastMessageAt', 'desc'));
    return (0, firestore_1.onSnapshot)(q, (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), onError);
}
async function assertCanSendMessage(chat, _senderRole) {
    if (!chat)
        throw new Error('المحادثة غير موجودة');
    // No expiry / status gate — chat stays open for both parties.
}
async function sendMessageCore(params) {
    const { bookingId, chat, senderId, senderRole, type, text, mediaUrl, mediaStoragePath, audioDurationMs } = params;
    await (0, firestore_1.addDoc)(messagesCol(bookingId), {
        senderId,
        senderRole,
        type,
        text: text ?? null,
        mediaUrl: mediaUrl ?? null,
        mediaStoragePath: mediaStoragePath ?? null,
        audioDurationMs: audioDurationMs ?? null,
        createdAt: (0, firestore_1.serverTimestamp)(),
        clientDeliveredAt: null,
        clientReadAt: null,
        adminDeliveredAt: null,
        adminReadAt: null,
    });
    const chatUpdates = {
        lastMessageText: previewForMessage(type, text ?? null),
        lastMessageType: type,
        lastMessageAt: (0, firestore_1.serverTimestamp)(),
        lastMessageSenderRole: senderRole,
        typingRole: null,
        typingUpdatedAt: null,
        updatedAt: (0, firestore_1.serverTimestamp)(),
    };
    if (senderRole === 'client') {
        chatUpdates.unreadForAdmin = (chat.unreadForAdmin || 0) + 1;
    }
    else {
        chatUpdates.unreadForUser = (chat.unreadForUser || 0) + 1;
    }
    await (0, firestore_1.updateDoc)(bookingChatRef(bookingId), chatUpdates);
    const fns = (0, functions_1.getFunctions)(undefined, 'us-central1');
    (0, functions_1.httpsCallable)(fns, 'sendChatPushNotification')({ bookingId }).catch((err) => {
        console.warn('Chat push notification failed:', err);
    });
}
async function sendTextMessage(params) {
    const trimmed = (params.text || '').trim();
    if (!trimmed)
        throw new Error('اكتب رسالة قبل الإرسال');
    await assertCanSendMessage(params.chat, params.senderRole);
    await sendMessageCore({ ...params, type: 'text', text: trimmed });
}
async function uploadChatMedia(bookingId, messageId, uri, mimeType) {
    const ext = mimeType.includes('audio') ? 'm4a' : mimeType.includes('png') ? 'png' : 'jpg';
    const path = `bookingChats/${bookingId}/${messageId}.${ext}`;
    const response = await fetch(uri);
    const blob = await response.blob();
    const storageRef = (0, storage_1.ref)(firebase_1.storage, path);
    await (0, storage_1.uploadBytes)(storageRef, blob, { contentType: mimeType });
    return { downloadUrl: await (0, storage_1.getDownloadURL)(storageRef), storagePath: path };
}
async function sendImageMessage(params) {
    if (params.fileSize && params.fileSize > exports.MAX_IMAGE_BYTES) {
        throw new Error('حجم الصورة كبير جداً');
    }
    await assertCanSendMessage(params.chat, params.senderRole);
    const id = `tmp_${Date.now()}`;
    const { downloadUrl, storagePath } = await uploadChatMedia(params.bookingId, id, params.localUri, params.mimeType || 'image/jpeg');
    await sendMessageCore({
        ...params,
        type: 'image',
        mediaUrl: downloadUrl,
        mediaStoragePath: storagePath,
    });
}
async function sendAudioMessage(params) {
    if (params.durationMs > exports.MAX_AUDIO_MS)
        throw new Error('التسجيل طويل جداً');
    await assertCanSendMessage(params.chat, params.senderRole);
    const id = `tmp_${Date.now()}`;
    const { downloadUrl, storagePath } = await uploadChatMedia(params.bookingId, id, params.localUri, 'audio/m4a');
    await sendMessageCore({
        ...params,
        type: 'audio',
        mediaUrl: downloadUrl,
        mediaStoragePath: storagePath,
        audioDurationMs: params.durationMs,
    });
}
async function setTypingState(bookingId, role) {
    await (0, firestore_1.updateDoc)(bookingChatRef(bookingId), {
        typingRole: role,
        typingUpdatedAt: (0, firestore_1.serverTimestamp)(),
    });
}
async function clearTypingState(bookingId) {
    await (0, firestore_1.updateDoc)(bookingChatRef(bookingId), {
        typingRole: null,
        typingUpdatedAt: null,
    });
}
function isOtherPartyTyping(chat, myRole, nowMs = Date.now()) {
    if (!chat?.typingRole || chat.typingRole === myRole)
        return false;
    const ts = chat.typingUpdatedAt;
    const ms = typeof ts?.toMillis === 'function' ? ts.toMillis() : 0;
    return nowMs - ms < exports.TYPING_STALE_MS;
}
async function markMessagesRead(bookingId, messages, recipientRole) {
    const deliveredField = recipientRole === 'client' ? 'clientDeliveredAt' : 'adminDeliveredAt';
    const readField = recipientRole === 'client' ? 'clientReadAt' : 'adminReadAt';
    const batch = (0, firestore_1.writeBatch)(firebase_1.db);
    let count = 0;
    messages.forEach((msg) => {
        if (msg.senderRole === recipientRole || msg[readField])
            return;
        const updates = { [readField]: (0, firestore_1.serverTimestamp)() };
        if (!msg[deliveredField])
            updates[deliveredField] = (0, firestore_1.serverTimestamp)();
        batch.update((0, firestore_1.doc)(firebase_1.db, exports.BOOKING_CHATS_COLLECTION, bookingId, 'messages', msg.id), updates);
        count += 1;
    });
    if (count > 0)
        await batch.commit();
    const unreadField = recipientRole === 'client' ? 'unreadForUser' : 'unreadForAdmin';
    await (0, firestore_1.updateDoc)(bookingChatRef(bookingId), { [unreadField]: 0 });
}
function getMessageReceiptStatus(message, viewerRole) {
    if (message.senderRole !== viewerRole)
        return null;
    const other = viewerRole === 'client' ? 'admin' : 'client';
    const readField = other === 'client' ? 'clientReadAt' : 'adminReadAt';
    const delField = other === 'client' ? 'clientDeliveredAt' : 'adminDeliveredAt';
    if (message[readField])
        return 'read';
    if (message[delField])
        return 'delivered';
    return 'sent';
}
