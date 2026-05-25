import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { db, storage } from '../firebase';
import {
  computeBookingChatExpiresAtTimestamp,
  isBookingChatExpired,
} from './bookingChatExpiry';

export const BOOKING_CHATS_COLLECTION = 'bookingChats';
export const MAX_CHAT_TEXT_LENGTH = 4000;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_AUDIO_MS = 120000;
export const TYPING_STALE_MS = 5000;

export type ChatSenderRole = 'client' | 'admin';
export type ChatMessageType = 'text' | 'image' | 'audio';

const bookingChatRef = (bookingId: string) => doc(db, BOOKING_CHATS_COLLECTION, bookingId);
const messagesCol = (bookingId: string) =>
  collection(db, BOOKING_CHATS_COLLECTION, bookingId, 'messages');

async function findSalonAdminUserId(stylistId: string) {
  const usersRef = collection(db, 'users');
  const snap = await getDocs(
    query(usersRef, where('stylistId', '==', stylistId), where('employeeRole', '==', 'admin'), limit(1))
  );
  if (!snap.empty) return snap.docs[0].id;
  const snap2 = await getDocs(
    query(usersRef, where('stylistId', '==', stylistId), where('role', '==', 'admin'), limit(1))
  );
  return snap2.empty ? null : snap2.docs[0].id;
}

function previewForMessage(type: ChatMessageType, text: string | null) {
  if (type === 'image') return 'صورة';
  if (type === 'audio') return 'رسالة صوتية';
  return (text || '').slice(0, 120);
}

export async function ensureBookingChatForBooking(
  bookingId: string,
  booking: Record<string, unknown>,
  clientProfile?: { name?: string } | null
) {
  if (!bookingId || !booking?.userId || !booking?.stylistId) {
    throw new Error('بيانات الحجز غير مكتملة');
  }
  const expiresAt = computeBookingChatExpiresAtTimestamp(
    booking.date as string,
    booking.endTime as string,
    booking.startTime as string,
    (booking.durationMinSnapshot as number) ?? null
  );
  if (!expiresAt) throw new Error('تعذر حساب مدة المحادثة');

  const adminUserId = await findSalonAdminUserId(booking.stylistId as string);
  const chatRef = bookingChatRef(bookingId);
  const existing = await getDoc(chatRef);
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
    updatedAt: serverTimestamp(),
  };

  if (!existing.exists()) {
    await setDoc(chatRef, {
      ...payload,
      lastMessageText: null,
      lastMessageType: null,
      lastMessageAt: serverTimestamp(),
      lastMessageSenderRole: null,
      unreadForUser: 0,
      unreadForAdmin: 0,
      typingRole: null,
      typingUpdatedAt: null,
      createdAt: serverTimestamp(),
    });
  } else {
    await updateDoc(chatRef, payload);
  }
  return bookingId;
}

export function subscribeBookingChat(
  bookingId: string,
  onData: (data: Record<string, unknown> | null) => void,
  onError?: (e: Error) => void
) {
  return onSnapshot(
    bookingChatRef(bookingId),
    (snap) => onData(snap.exists() ? { id: snap.id, ...snap.data() } : null),
    onError
  );
}

export function subscribeBookingMessages(
  bookingId: string,
  onData: (rows: Record<string, unknown>[]) => void,
  onError?: (e: Error) => void
) {
  const q = query(messagesCol(bookingId), orderBy('createdAt', 'asc'));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    onError
  );
}

export function subscribeSalonBookingChats(
  stylistId: string,
  onData: (rows: Record<string, unknown>[]) => void,
  onError?: (e: Error) => void
) {
  const q = query(
    collection(db, BOOKING_CHATS_COLLECTION),
    where('stylistId', '==', stylistId),
    orderBy('lastMessageAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    onError
  );
}

export async function assertCanSendMessage(chat: Record<string, unknown>, senderRole: ChatSenderRole) {
  if (!chat) throw new Error('المحادثة غير موجودة');
  if (isBookingChatExpired(chat.expiresAt as { toMillis?: () => number })) {
    throw new Error('انتهت مدة المحادثة لهذا الحجز');
  }
}

async function sendMessageCore(params: {
  bookingId: string;
  chat: Record<string, unknown>;
  senderId: string;
  senderRole: ChatSenderRole;
  type: ChatMessageType;
  text?: string | null;
  mediaUrl?: string | null;
  mediaStoragePath?: string | null;
  audioDurationMs?: number | null;
}) {
  const { bookingId, chat, senderId, senderRole, type, text, mediaUrl, mediaStoragePath, audioDurationMs } =
    params;
  await addDoc(messagesCol(bookingId), {
    senderId,
    senderRole,
    type,
    text: text ?? null,
    mediaUrl: mediaUrl ?? null,
    mediaStoragePath: mediaStoragePath ?? null,
    audioDurationMs: audioDurationMs ?? null,
    createdAt: serverTimestamp(),
    clientDeliveredAt: null,
    clientReadAt: null,
    adminDeliveredAt: null,
    adminReadAt: null,
  });

  const chatUpdates: Record<string, unknown> = {
    lastMessageText: previewForMessage(type, text ?? null),
    lastMessageType: type,
    lastMessageAt: serverTimestamp(),
    lastMessageSenderRole: senderRole,
    typingRole: null,
    typingUpdatedAt: null,
    updatedAt: serverTimestamp(),
  };
  if (senderRole === 'client') {
    chatUpdates.unreadForAdmin = ((chat.unreadForAdmin as number) || 0) + 1;
  } else {
    chatUpdates.unreadForUser = ((chat.unreadForUser as number) || 0) + 1;
  }
  await updateDoc(bookingChatRef(bookingId), chatUpdates);

  const fns = getFunctions(undefined, 'us-central1');
  httpsCallable(fns, 'sendChatPushNotification')({ bookingId }).catch((err) => {
    console.warn('Chat push notification failed:', err);
  });
}

export async function sendTextMessage(params: {
  bookingId: string;
  chat: Record<string, unknown>;
  senderId: string;
  senderRole: ChatSenderRole;
  text: string;
}) {
  const trimmed = (params.text || '').trim();
  if (!trimmed) throw new Error('اكتب رسالة قبل الإرسال');
  await assertCanSendMessage(params.chat, params.senderRole);
  await sendMessageCore({ ...params, type: 'text', text: trimmed });
}

export async function uploadChatMedia(
  bookingId: string,
  messageId: string,
  uri: string,
  mimeType: string
) {
  const ext = mimeType.includes('audio') ? 'm4a' : mimeType.includes('png') ? 'png' : 'jpg';
  const path = `bookingChats/${bookingId}/${messageId}.${ext}`;
  const response = await fetch(uri);
  const blob = await response.blob();
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, blob, { contentType: mimeType });
  return { downloadUrl: await getDownloadURL(storageRef), storagePath: path };
}

export async function sendImageMessage(params: {
  bookingId: string;
  chat: Record<string, unknown>;
  senderId: string;
  senderRole: ChatSenderRole;
  localUri: string;
  mimeType?: string;
  fileSize?: number;
}) {
  if (params.fileSize && params.fileSize > MAX_IMAGE_BYTES) {
    throw new Error('حجم الصورة كبير جداً');
  }
  await assertCanSendMessage(params.chat, params.senderRole);
  const id = `tmp_${Date.now()}`;
  const { downloadUrl, storagePath } = await uploadChatMedia(
    params.bookingId,
    id,
    params.localUri,
    params.mimeType || 'image/jpeg'
  );
  await sendMessageCore({
    ...params,
    type: 'image',
    mediaUrl: downloadUrl,
    mediaStoragePath: storagePath,
  });
}

export async function sendAudioMessage(params: {
  bookingId: string;
  chat: Record<string, unknown>;
  senderId: string;
  senderRole: ChatSenderRole;
  localUri: string;
  durationMs: number;
}) {
  if (params.durationMs > MAX_AUDIO_MS) throw new Error('التسجيل طويل جداً');
  await assertCanSendMessage(params.chat, params.senderRole);
  const id = `tmp_${Date.now()}`;
  const { downloadUrl, storagePath } = await uploadChatMedia(
    params.bookingId,
    id,
    params.localUri,
    'audio/m4a'
  );
  await sendMessageCore({
    ...params,
    type: 'audio',
    mediaUrl: downloadUrl,
    mediaStoragePath: storagePath,
    audioDurationMs: params.durationMs,
  });
}

export async function setTypingState(bookingId: string, role: ChatSenderRole) {
  await updateDoc(bookingChatRef(bookingId), {
    typingRole: role,
    typingUpdatedAt: serverTimestamp(),
  });
}

export async function clearTypingState(bookingId: string) {
  await updateDoc(bookingChatRef(bookingId), {
    typingRole: null,
    typingUpdatedAt: null,
  });
}

export function isOtherPartyTyping(
  chat: Record<string, unknown> | null,
  myRole: ChatSenderRole,
  nowMs = Date.now()
) {
  if (!chat?.typingRole || chat.typingRole === myRole) return false;
  const ts = chat.typingUpdatedAt as { toMillis?: () => number };
  const ms = typeof ts?.toMillis === 'function' ? ts.toMillis() : 0;
  return nowMs - ms < TYPING_STALE_MS;
}

export async function markMessagesRead(
  bookingId: string,
  messages: Record<string, unknown>[],
  recipientRole: ChatSenderRole
) {
  const deliveredField = recipientRole === 'client' ? 'clientDeliveredAt' : 'adminDeliveredAt';
  const readField = recipientRole === 'client' ? 'clientReadAt' : 'adminReadAt';
  const batch = writeBatch(db);
  let count = 0;
  messages.forEach((msg) => {
    if (msg.senderRole === recipientRole || msg[readField]) return;
    const updates: Record<string, unknown> = { [readField]: serverTimestamp() };
    if (!msg[deliveredField]) updates[deliveredField] = serverTimestamp();
    batch.update(doc(db, BOOKING_CHATS_COLLECTION, bookingId, 'messages', msg.id as string), updates);
    count += 1;
  });
  if (count > 0) await batch.commit();
  const unreadField = recipientRole === 'client' ? 'unreadForUser' : 'unreadForAdmin';
  await updateDoc(bookingChatRef(bookingId), { [unreadField]: 0 });
}

export function getMessageReceiptStatus(message: Record<string, unknown>, viewerRole: ChatSenderRole) {
  if (message.senderRole !== viewerRole) return null;
  const other = viewerRole === 'client' ? 'admin' : 'client';
  const readField = other === 'client' ? 'clientReadAt' : 'adminReadAt';
  const delField = other === 'client' ? 'clientDeliveredAt' : 'adminDeliveredAt';
  if (message[readField]) return 'read';
  if (message[delField]) return 'delivered';
  return 'sent';
}

export { isBookingChatExpired };
