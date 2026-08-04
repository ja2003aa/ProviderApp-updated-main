import * as admin from 'firebase-admin';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import {
  isSalonStaffForStylist,
  sendChatPushForMessage,
} from './chatPush';

const BOOKING_CHATS = 'bookingChats';

type CallablePayload = {
  bookingId?: string;
  senderRole?: 'client' | 'admin';
  senderId?: string;
  messageId?: string;
  messageType?: string | null;
  messageText?: string | null;
};

export const sendChatPushNotification = onCall(
  { region: 'us-central1' },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'يجب تسجيل الدخول');
    }

    const data = (request.data || {}) as CallablePayload;
    const bookingId = String(data.bookingId || '').trim();
    const senderRole = data.senderRole;
    const messageId = String(data.messageId || '').trim();

    if (!bookingId || !senderRole || !messageId) {
      throw new HttpsError(
        'invalid-argument',
        'bookingId و senderRole و messageId مطلوبة'
      );
    }

    if (senderRole !== 'client' && senderRole !== 'admin') {
      throw new HttpsError('invalid-argument', 'senderRole غير صالح');
    }

    const db = admin.firestore();
    const chatSnap = await db.collection(BOOKING_CHATS).doc(bookingId).get();
    if (!chatSnap.exists) {
      throw new HttpsError('not-found', 'المحادثة غير موجودة');
    }

    const chat = chatSnap.data() as Record<string, unknown>;
    const stylistId = String(chat.stylistId || '');
    const userId = String(chat.userId || '');
    if (!stylistId || !userId) {
      throw new HttpsError('failed-precondition', 'بيانات المحادثة غير مكتملة');
    }

    const uid = request.auth.uid;
    const isClient = uid === userId;
    const isStaff = await isSalonStaffForStylist(db, uid, stylistId);
    if (!isClient && !isStaff) {
      throw new HttpsError('permission-denied', 'غير مصرح');
    }

    const senderId = String(data.senderId || uid);
    if (senderRole === 'client' && senderId !== userId) {
      throw new HttpsError('permission-denied', 'مرسل غير صالح');
    }
    if (senderRole === 'admin' && senderId !== uid && !isStaff) {
      throw new HttpsError('permission-denied', 'مرسل غير صالح');
    }

    const result = await sendChatPushForMessage(db, {
      chatId: bookingId,
      messageId,
      stylistId,
      userId,
      senderRole,
      senderId,
      messageType: data.messageType ?? (chat.lastMessageType as string) ?? 'text',
      messageText:
        data.messageText ??
        (typeof chat.lastMessageText === 'string' ? chat.lastMessageText : null),
      clientName: typeof chat.clientName === 'string' ? chat.clientName : null,
    });

    return result;
  }
);
