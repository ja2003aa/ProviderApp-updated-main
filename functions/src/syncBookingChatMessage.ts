import * as admin from 'firebase-admin';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import * as functions from 'firebase-functions/v1';
import { sendChatPushForMessage } from './chatPush';

const BOOKING_CHATS = 'bookingChats';
const OPEN_UNTIL = Timestamp.fromDate(new Date('2099-12-31T23:59:59.000Z'));

function buildClientChatId(stylistId: string, userId: string) {
  return `client_${stylistId}_${userId}`;
}

function previewForMessage(type: string, text: string | null) {
  if (type === 'image') return 'صورة';
  if (type === 'audio') return 'رسالة صوتية';
  return (text || '').slice(0, 120);
}

/**
 * Gen 1 Firestore trigger — Firestore is me-central2 but Cloud Functions Gen2
 * cannot deploy there; Gen1 + us-central1 works (same as recordPromoCodeUsageOnOrderCreate).
 */
export const syncBookingChatMessage = functions
  .region('us-central1')
  .firestore.document(`${BOOKING_CHATS}/{chatId}/messages/{messageId}`)
  .onCreate(async (snap, context) => {
    const chatId = context.params.chatId as string;
    const messageId = context.params.messageId as string;
    const message = snap.data();
    if (!message) return;

    const db = admin.firestore();
    const chatSnap = await db.collection(BOOKING_CHATS).doc(chatId).get();
    if (!chatSnap.exists) return;

    const chat = chatSnap.data() as Record<string, unknown>;
    const stylistId = String(chat.stylistId || '');
    const userId = String(chat.userId || '');
    if (!stylistId || !userId) return;

    const canonicalId = buildClientChatId(stylistId, userId);
    const relatedSnap = await db
      .collection(BOOKING_CHATS)
      .where('stylistId', '==', stylistId)
      .where('userId', '==', userId)
      .get();

    const batch = db.batch();
    let writes = 0;

    const messagePayload = { ...message };
    delete (messagePayload as { syncSource?: unknown }).syncSource;

    for (const docSnap of relatedSnap.docs) {
      const targetId = docSnap.id;
      const targetRef = db.collection(BOOKING_CHATS).doc(targetId).collection('messages').doc(messageId);

      if (targetId === chatId) {
        const sourcePatch: Record<string, unknown> = {
          expiresAt: OPEN_UNTIL,
          updatedAt: FieldValue.serverTimestamp(),
          ...(targetId === canonicalId ? {} : { mergedIntoChatId: canonicalId }),
        };
        if (message.senderRole === 'client') {
          sourcePatch.hiddenForAdmin = false;
          sourcePatch.hiddenForUser = false;
        } else if (message.senderRole === 'admin') {
          sourcePatch.hiddenForUser = false;
        }
        batch.set(db.collection(BOOKING_CHATS).doc(targetId), sourcePatch, { merge: true });
        writes += 1;
        continue;
      }

      const existing = await targetRef.get();
      if (existing.exists) continue;

      batch.set(targetRef, {
        ...messagePayload,
        syncSource: chatId,
      });
      writes += 1;

      const unreadPatch: Record<string, unknown> = {
        lastMessageText: previewForMessage(String(message.type || 'text'), (message.text as string) || null),
        lastMessageType: message.type || 'text',
        lastMessageAt: message.createdAt || FieldValue.serverTimestamp(),
        lastMessageSenderRole: message.senderRole || null,
        updatedAt: FieldValue.serverTimestamp(),
        expiresAt: OPEN_UNTIL,
        mergedIntoChatId: canonicalId,
      };

      if (message.senderRole === 'client') {
        unreadPatch.unreadForAdmin = FieldValue.increment(1);
        unreadPatch.hiddenForAdmin = false;
        unreadPatch.hiddenForUser = false;
      } else if (message.senderRole === 'admin') {
        unreadPatch.unreadForUser = FieldValue.increment(1);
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
        await sendChatPushForMessage(db, {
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
      } catch (error) {
        console.error('[syncBookingChatMessage] push failed', error);
      }
    }
  });
