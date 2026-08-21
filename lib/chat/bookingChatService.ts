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
  startAfter,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { mergeShowcaseChats, isShowcaseId } from '../demo/showcaseSalon';
import { normalizeAvatarColorIndex } from '../avatar/personAvatar';
import { resolveChatClientAvatarColorIndex } from '../avatar/clientAvatarFirestore';
import { db, storage } from '../firebase';
import {
  computeBookingChatExpiresAtTimestamp,
  isBookingChatExpired,
} from './bookingChatExpiry';
import { readUriAsUploadBlob } from './readLocalMediaUri';
import { uploadChatAudioFile } from './uploadChatAudioFile';

export const BOOKING_CHATS_COLLECTION = 'bookingChats';
export const MAX_CHAT_TEXT_LENGTH = 4000;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_AUDIO_MS = 120000;
export const BOOKING_CHAT_MESSAGE_PAGE_SIZE = 50;
export const TYPING_STALE_MS = 5000;

export type ChatSenderRole = 'client' | 'admin';
export type ChatMessageType = 'text' | 'image' | 'audio';

const bookingChatRef = (chatId: string) => doc(db, BOOKING_CHATS_COLLECTION, chatId);
const messagesCol = (chatId: string) =>
  collection(db, BOOKING_CHATS_COLLECTION, chatId, 'messages');
const resolvedChatIdCache = new Map<string, string>();

/** One chat per client per salon — not per booking. */
export function buildClientChatId(stylistId: string, userId: string): string {
  return `client_${stylistId}_${userId}`;
}

export function timestampMs(value: unknown): number {
  if (!value) return 0;
  if (typeof (value as { toMillis?: () => number }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  const d = new Date(value as string | number);
  return Number.isNaN(d.getTime()) ? 0 : d.getTime();
}

/** Provider inbox: after admin delete, hide old preview until a new message arrives. */
export function getAdminChatPreview(chat: Record<string, unknown>) {
  const clearedAt = timestampMs(chat.adminClearedAt);
  const lastAt = timestampMs(chat.lastMessageAt);
  if (clearedAt > 0 && lastAt <= clearedAt) {
    return { text: 'ابدئي المحادثة مع العميلة', type: null as string | null };
  }
  return {
    text: String(chat.lastMessageText || '').trim() || 'ابدئي المحادثة مع العميلة',
    type: (chat.lastMessageType as string) || null,
  };
}

export function getAdminUnreadCount(chat: Record<string, unknown>) {
  const clearedAt = timestampMs(chat.adminClearedAt);
  const lastAt = timestampMs(chat.lastMessageAt);
  if (clearedAt > 0 && lastAt <= clearedAt) return 0;
  return Number(chat.unreadForAdmin) || 0;
}

/** Provider sees only messages after she deleted the chat locally. */
export function filterMessagesForAdminView(
  messages: Record<string, unknown>[],
  chat: Record<string, unknown> | null
) {
  const clearedAt = timestampMs(chat?.adminClearedAt);
  if (!clearedAt) return messages;
  return messages.filter((m) => timestampMs(m.createdAt) > clearedAt);
}

/** Client sees only messages after she deleted the chat locally. */
export function filterMessagesForClientView(
  messages: Record<string, unknown>[],
  chat: Record<string, unknown> | null
) {
  const clearedAt = timestampMs(chat?.userClearedAt);
  if (!clearedAt) return messages;
  return messages.filter((m) => timestampMs(m.createdAt) > clearedAt);
}

function resolveClientNameFromChat(...chats: Record<string, unknown>[]): string {
  for (const chat of chats) {
    const name = typeof chat.clientName === 'string' ? chat.clientName.trim() : '';
    if (name && name !== 'عميلة') return name;
  }
  for (const chat of chats) {
    const name = typeof chat.clientName === 'string' ? chat.clientName.trim() : '';
    if (name) return name;
  }
  return 'عميلة';
}

function resolveClientAvatarFromChat(...chats: Record<string, unknown>[]): string | null {
  for (const chat of chats) {
    const url =
      (typeof chat.clientAvatarUrl === 'string' && chat.clientAvatarUrl.trim()) ||
      (typeof chat.clientPhotoUrl === 'string' && chat.clientPhotoUrl.trim()) ||
      '';
    if (url) return url;
  }
  return null;
}

function resolveClientAvatarColorFromChat(...chats: Record<string, unknown>[]): number | null {
  for (const chat of chats) {
    const index = normalizeAvatarColorIndex(chat.clientAvatarColorIndex);
    if (index !== null) return index;
  }
  return null;
}

function mergeSalonChatRows(
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>
): Record<string, unknown> {
  const existingAt = timestampMs(existing.lastMessageAt);
  const incomingAt = timestampMs(incoming.lastMessageAt);
  const newer = incomingAt >= existingAt ? incoming : existing;
  const older = newer === incoming ? existing : incoming;
  const clientName = resolveClientNameFromChat(newer, older);
  const clientAvatarUrl = resolveClientAvatarFromChat(newer, older);
  const clientAvatarColorIndex = resolveClientAvatarColorFromChat(newer, older);
  const merged: Record<string, unknown> = { ...newer };
  if (clientName !== newer.clientName) merged.clientName = clientName;
  if (clientAvatarUrl && clientAvatarUrl !== newer.clientAvatarUrl) {
    merged.clientAvatarUrl = clientAvatarUrl;
  }
  if (
    clientAvatarColorIndex !== null &&
    clientAvatarColorIndex !== normalizeAvatarColorIndex(newer.clientAvatarColorIndex)
  ) {
    merged.clientAvatarColorIndex = clientAvatarColorIndex;
  }
  return merged;
}

/** Admin inbox: hide deleted chats and keep one row per client. */
export function normalizeSalonChatsForAdmin(rows: Record<string, unknown>[]) {
  const visible = rows.filter((row) => row.hiddenForAdmin !== true);
  const byClient = new Map<string, Record<string, unknown>>();

  visible.forEach((chat) => {
    const userId = String(chat.userId || '');
    const key = userId || String(chat.id);
    const existing = byClient.get(key);
    byClient.set(key, existing ? mergeSalonChatRows(existing, chat) : chat);
  });

  return Array.from(byClient.values()).sort(
    (a, b) => timestampMs(b.lastMessageAt) - timestampMs(a.lastMessageAt)
  );
}

async function fetchClientProfileForSalon(
  stylistId: string,
  userId: string
): Promise<{ name: string | null; avatarUrl: string | null }> {
  if (!stylistId || !userId) return { name: null, avatarUrl: null };
  try {
    const snap = await getDocs(
      query(
        collection(db, 'clients'),
        where('stylistId', '==', stylistId),
        where('userId', '==', userId),
        limit(1)
      )
    );
    if (!snap.empty) {
      const data = snap.docs[0].data() as Record<string, unknown>;
      const name =
        (typeof data.nameSnapshot === 'string' && data.nameSnapshot.trim()) || null;
      return { name, avatarUrl: null };
    }
  } catch {
    // fall through
  }
  return { name: null, avatarUrl: null };
}

function chatNeedsProfileEnrichment(chat: Record<string, unknown>): boolean {
  if (isShowcaseId(String(chat.id))) return false;
  const name = typeof chat.clientName === 'string' ? chat.clientName.trim() : '';
  const avatar =
    (typeof chat.clientAvatarUrl === 'string' && chat.clientAvatarUrl.trim()) || '';
  const colorIndex = normalizeAvatarColorIndex(chat.clientAvatarColorIndex);
  const userId = typeof chat.userId === 'string' ? chat.userId : '';
  if (!userId) return !name || !avatar || colorIndex === null;
  return !name || !avatar || colorIndex === null;
}

/** Fill missing clientName / clientAvatarUrl / clientAvatarColorIndex. */
export async function enrichSalonChatsForAdmin(
  chats: Record<string, unknown>[]
): Promise<Record<string, unknown>[]> {
  if (!chats.some(chatNeedsProfileEnrichment)) return chats;

  const profileBySalonUser = new Map<string, { name: string | null; avatarUrl: string | null }>();
  await Promise.all(
    chats
      .filter(chatNeedsProfileEnrichment)
      .map(async (chat) => {
        const userId = String(chat.userId || '');
        const stylistId = String(chat.stylistId || '');
        if (!userId || !stylistId) return;
        const key = `${stylistId}:${userId}`;
        if (profileBySalonUser.has(key)) return;
        profileBySalonUser.set(key, await fetchClientProfileForSalon(stylistId, userId));
      })
  );

  return Promise.all(
    chats.map(async (chat) => {
      if (!chatNeedsProfileEnrichment(chat)) return chat;

      const userId = typeof chat.userId === 'string' ? chat.userId : '';
      const stylistId = typeof chat.stylistId === 'string' ? chat.stylistId : '';
      const currentName = typeof chat.clientName === 'string' ? chat.clientName.trim() : '';
      const currentAvatar =
        (typeof chat.clientAvatarUrl === 'string' && chat.clientAvatarUrl.trim()) || '';

      const profile = userId && stylistId
        ? profileBySalonUser.get(`${stylistId}:${userId}`)
        : undefined;
      const next: Record<string, unknown> = { ...chat };

      if (!currentName && profile?.name) next.clientName = profile.name;
      if (!currentAvatar && profile?.avatarUrl) next.clientAvatarUrl = profile.avatarUrl;

      if (normalizeAvatarColorIndex(next.clientAvatarColorIndex) === null) {
        const index = await resolveChatClientAvatarColorIndex({
          stylistId,
          userId: userId || null,
          chatColorIndex: next.clientAvatarColorIndex,
        });
        next.clientAvatarColorIndex = index;
        const chatId = String(chat.id || '');
        if (chatId) {
          updateDoc(bookingChatRef(chatId), { clientAvatarColorIndex: index }).catch(() => {});
        }
      }

      return next;
    })
  );
}

/** @deprecated Use enrichSalonChatsForAdmin */
export async function enrichSalonChatsClientNames(
  chats: Record<string, unknown>[]
): Promise<Record<string, unknown>[]> {
  return enrichSalonChatsForAdmin(chats);
}

async function migrateLegacyBookingChatIfNeeded(legacyBookingId: string, canonicalChatId: string) {
  if (legacyBookingId === canonicalChatId) return;

  const legacyRef = bookingChatRef(legacyBookingId);
  const legacySnap = await getDoc(legacyRef);
  if (!legacySnap.exists()) return;

  const legacyData = legacySnap.data() as Record<string, unknown>;
  if (legacyData.mergedIntoChatId || legacyData.hiddenForAdmin === true) return;

  const canonRef = bookingChatRef(canonicalChatId);
  const canonSnap = await getDoc(canonRef);

  const legacyMsgsSnap = await getDocs(query(messagesCol(legacyBookingId), orderBy('createdAt', 'asc')));
  if (!legacyMsgsSnap.empty) {
    let batch = writeBatch(db);
    let ops = 0;
    for (const msgDoc of legacyMsgsSnap.docs) {
      batch.set(
        doc(db, BOOKING_CHATS_COLLECTION, canonicalChatId, 'messages', msgDoc.id),
        msgDoc.data(),
        { merge: true }
      );
      ops += 1;
      if (ops >= 400) {
        await batch.commit();
        batch = writeBatch(db);
        ops = 0;
      }
    }
    if (ops > 0) await batch.commit();
  }

  const legacyAt = timestampMs(legacyData.lastMessageAt);
  const canonAt = canonSnap.exists() ? timestampMs(canonSnap.data()?.lastMessageAt) : 0;

  if (legacyAt >= canonAt && legacyData.lastMessageText) {
    const mergedClientName = resolveClientNameFromChat(
      canonSnap.exists() ? (canonSnap.data() as Record<string, unknown>) : {},
      legacyData
    );
    await updateDoc(canonRef, {
      lastMessageText: legacyData.lastMessageText,
      lastMessageType: legacyData.lastMessageType ?? null,
      lastMessageAt: legacyData.lastMessageAt,
      lastMessageSenderRole: legacyData.lastMessageSenderRole ?? null,
      ...(mergedClientName !== 'عميلة' ? { clientName: mergedClientName } : {}),
      ...(resolveClientAvatarFromChat(legacyData, canonSnap.exists() ? (canonSnap.data() as Record<string, unknown>) : {})
        ? {
            clientAvatarUrl: resolveClientAvatarFromChat(
              legacyData,
              canonSnap.exists() ? (canonSnap.data() as Record<string, unknown>) : {}
            ),
          }
        : {}),
      unreadForAdmin: Math.max(
        (canonSnap.data()?.unreadForAdmin as number) || 0,
        (legacyData.unreadForAdmin as number) || 0
      ),
      unreadForUser: Math.max(
        (canonSnap.data()?.unreadForUser as number) || 0,
        (legacyData.unreadForUser as number) || 0
      ),
      updatedAt: serverTimestamp(),
    });
  }

  await updateDoc(legacyRef, {
    hiddenForAdmin: true,
    hiddenForUser: true,
    mergedIntoChatId: canonicalChatId,
    updatedAt: serverTimestamp(),
  });
}

export async function resolveChatDocumentId(idOrBookingId: string): Promise<string> {
  const key = String(idOrBookingId || '').trim();
  if (!key) return idOrBookingId;

  const cached = resolvedChatIdCache.get(key);
  if (cached) return cached;

  const directSnap = await getDoc(bookingChatRef(key));
  if (directSnap.exists()) {
    const data = directSnap.data() as Record<string, unknown>;
    if (typeof data.mergedIntoChatId === 'string' && data.mergedIntoChatId.length > 0) {
      resolvedChatIdCache.set(key, data.mergedIntoChatId);
      return data.mergedIntoChatId;
    }
    const userId = data.userId as string | undefined;
    const stylistId = data.stylistId as string | undefined;
    if (userId && stylistId) {
      const canonicalId = buildClientChatId(stylistId, userId);
      if (canonicalId !== key) {
        const canonicalSnap = await getDoc(bookingChatRef(canonicalId));
        if (canonicalSnap.exists() && canonicalSnap.data()?.hiddenForAdmin !== true) {
          resolvedChatIdCache.set(key, canonicalId);
          return canonicalId;
        }
      }
    }
    resolvedChatIdCache.set(key, key);
    return key;
  }

  const bookingSnap = await getDoc(doc(db, 'bookings', key));
  if (bookingSnap.exists()) {
    const booking = bookingSnap.data() as Record<string, unknown>;
    if (booking.userId && booking.stylistId) {
      const canonicalId = buildClientChatId(booking.stylistId as string, booking.userId as string);
      resolvedChatIdCache.set(key, canonicalId);
      return canonicalId;
    }
  }

  resolvedChatIdCache.set(key, key);
  return key;
}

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

type ClientChatProfile = {
  name?: string;
  avatarUrl?: string | null;
  avatarColorIndex?: number | null;
};

async function upsertClientSalonChatDoc(params: {
  stylistId: string;
  userId: string;
  clientProfile?: ClientChatProfile | null;
  bookingFields?: Record<string, unknown>;
  reopenForAdmin?: boolean;
}) {
  const { stylistId, userId, clientProfile, bookingFields, reopenForAdmin = true } = params;
  const chatId = buildClientChatId(stylistId, userId);
  const expiresAt = computeBookingChatExpiresAtTimestamp();
  const adminUserId = await findSalonAdminUserId(stylistId);
  const chatRef = bookingChatRef(chatId);
  const existing = await getDoc(chatRef);
  const existingData = existing.exists()
    ? (existing.data() as Record<string, unknown>)
    : null;
  const clientAvatarColorIndex = await resolveChatClientAvatarColorIndex({
    stylistId,
    userId,
    chatColorIndex:
      clientProfile?.avatarColorIndex ??
      existingData?.clientAvatarColorIndex ??
      bookingFields?.clientAvatarColorIndex,
  });

  const payload: Record<string, unknown> = {
    userId,
    stylistId,
    adminUserId,
    clientName:
      clientProfile?.name ||
      bookingFields?.clientNameSnapshot ||
      existingData?.clientName ||
      'عميلة',
    clientAvatarUrl:
      clientProfile?.avatarUrl ||
      (typeof bookingFields?.clientAvatarUrl === 'string' ? bookingFields.clientAvatarUrl : null) ||
      existingData?.clientAvatarUrl ||
      null,
    clientAvatarColorIndex,
    salonName: bookingFields?.stylistNameSnapshot || existingData?.salonName || null,
    expiresAt,
    retainedForAdmin: true,
    updatedAt: serverTimestamp(),
  };

  if (bookingFields?.bookingId) {
    payload.bookingId = bookingFields.bookingId;
    payload.lastBookingId = bookingFields.bookingId;
  } else if (existingData?.lastBookingId) {
    payload.lastBookingId = existingData.lastBookingId;
    payload.bookingId = existingData.bookingId ?? existingData.lastBookingId;
  }

  if (bookingFields?.orderId !== undefined) payload.orderId = bookingFields.orderId;
  if (bookingFields?.serviceNameSnapshot) payload.serviceName = bookingFields.serviceNameSnapshot;
  if (bookingFields?.date) payload.bookingDate = bookingFields.date;
  if (bookingFields?.startTime) payload.bookingStartTime = bookingFields.startTime;
  if (bookingFields?.endTime) payload.bookingEndTime = bookingFields.endTime;

  if (reopenForAdmin) {
    payload.hiddenForAdmin = false;
  }

  if (!existing.exists()) {
    await setDoc(chatRef, {
      ...payload,
      hiddenForUser: false,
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

  return chatId;
}

/** One persistent chat per client + salon — works with or without a booking. */
export async function ensureClientSalonChat(
  stylistId: string,
  userId: string,
  clientProfile?: ClientChatProfile | null,
  options?: { salonName?: string | null; reopenForAdmin?: boolean }
) {
  if (!stylistId || !userId) {
    throw new Error('بيانات المحادثة غير مكتملة');
  }

  const chatId = await upsertClientSalonChatDoc({
    stylistId,
    userId,
    clientProfile,
    bookingFields: options?.salonName ? { stylistNameSnapshot: options.salonName } : undefined,
    reopenForAdmin: options?.reopenForAdmin !== false,
  });

  await ensureConversationChatsOpen(stylistId, userId);
  return chatId;
}

export async function ensureBookingChatForBooking(
  bookingId: string,
  booking: Record<string, unknown>,
  clientProfile?: ClientChatProfile | null
) {
  if (!bookingId || !booking?.userId || !booking?.stylistId) {
    throw new Error('بيانات الحجز غير مكتملة');
  }

  const stylistId = booking.stylistId as string;
  const userId = booking.userId as string;

  const chatId = await upsertClientSalonChatDoc({
    stylistId,
    userId,
    clientProfile,
    bookingFields: {
      bookingId,
      orderId: booking.orderId || null,
      clientNameSnapshot: booking.clientNameSnapshot,
      clientAvatarUrl: booking.clientAvatarUrl,
      clientAvatarColorIndex: booking.clientAvatarColorIndex,
      stylistNameSnapshot: booking.stylistNameSnapshot,
      serviceNameSnapshot: booking.serviceNameSnapshot,
      date: booking.date,
      startTime: booking.startTime,
      endTime: booking.endTime,
    },
    reopenForAdmin: true,
  });

  if (bookingId !== chatId) {
    await migrateLegacyBookingChatIfNeeded(bookingId, chatId);
  }

  await ensureConversationChatsOpen(stylistId, userId);

  return chatId;
}

export async function reopenBookingChatForAdmin(chatId: string) {
  const snap = await getDoc(bookingChatRef(chatId));
  if (!snap.exists()) return;
  await updateDoc(bookingChatRef(chatId), {
    hiddenForAdmin: false,
    updatedAt: serverTimestamp(),
  });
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

export function subscribeBookingMessagesRecent(
  bookingId: string,
  onData: (rows: Record<string, unknown>[], hasMore: boolean) => void,
  onError?: (e: Error) => void,
  pageSize = BOOKING_CHAT_MESSAGE_PAGE_SIZE
) {
  const q = query(
    messagesCol(bookingId),
    orderBy('createdAt', 'desc'),
    limit(pageSize)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() })).reverse();
      onData(rows, snap.docs.length >= pageSize);
    },
    onError
  );
}

export async function fetchOlderBookingMessages(
  bookingId: string,
  beforeCreatedAt: unknown,
  pageSize = BOOKING_CHAT_MESSAGE_PAGE_SIZE
) {
  const q = query(
    messagesCol(bookingId),
    orderBy('createdAt', 'desc'),
    startAfter(beforeCreatedAt),
    limit(pageSize)
  );
  const snap = await getDocs(q);
  const messages = snap.docs.map((d) => ({ id: d.id, ...d.data() })).reverse();
  return {
    messages,
    hasMore: snap.docs.length >= pageSize,
  };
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
    (snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      onData(mergeShowcaseChats(normalizeSalonChatsForAdmin(rows), stylistId));
    },
    (error) => {
      onData(mergeShowcaseChats([], stylistId));
      onError?.(error);
    }
  );
}

/** Hide chat from provider inbox only; client keeps full history. */
export async function hideBookingChatForAdmin(chatId: string) {
  if (isShowcaseId(chatId)) return;
  await updateDoc(bookingChatRef(chatId), {
    hiddenForAdmin: true,
    adminClearedAt: serverTimestamp(),
    unreadForAdmin: 0,
    updatedAt: serverTimestamp(),
  });
}

/** Hide chat from client inbox only; provider keeps full history. */
export async function hideBookingChatForUser(chatId: string) {
  await updateDoc(bookingChatRef(chatId), {
    hiddenForUser: true,
    userClearedAt: serverTimestamp(),
    unreadForUser: 0,
    updatedAt: serverTimestamp(),
  });
}

async function fetchConversationChatIds(stylistId: string, userId: string): Promise<string[]> {
  const canonicalId = buildClientChatId(stylistId, userId);
  const ids = new Set<string>([canonicalId]);
  try {
    const snap = await getDocs(
      query(
        collection(db, BOOKING_CHATS_COLLECTION),
        where('stylistId', '==', stylistId),
        where('userId', '==', userId)
      )
    );
    snap.forEach((d) => ids.add(d.id));
  } catch (err) {
    console.warn('fetchConversationChatIds:', err);
  }
  return Array.from(ids);
}

/** Keep every chat row for this client/salon open and visible to both apps. */
async function ensureConversationChatsOpen(stylistId: string, userId: string) {
  const expiresAt = computeBookingChatExpiresAtTimestamp();
  const chatIds = await fetchConversationChatIds(stylistId, userId);
  const canonicalId = buildClientChatId(stylistId, userId);

  await Promise.all(
    chatIds.map(async (chatId) => {
      const isCanonical = chatId === canonicalId;
      const patch: Record<string, unknown> = {
        expiresAt,
        updatedAt: serverTimestamp(),
      };
      if (!isCanonical) {
        patch.mergedIntoChatId = canonicalId;
      }
      await updateDoc(bookingChatRef(chatId), patch).catch(() => {});
    })
  );
}

/** Sync one message to every chat document for this client/salon (provider + customer apps). */
async function broadcastMessageToConversation(params: {
  stylistId: string;
  userId: string;
  messageId: string;
  senderId: string;
  senderRole: ChatSenderRole;
  type: ChatMessageType;
  text?: string | null;
  mediaUrl?: string | null;
  mediaStoragePath?: string | null;
  audioDurationMs?: number | null;
}) {
  const {
    stylistId,
    userId,
    messageId,
    senderId,
    senderRole,
    type,
    text,
    mediaUrl,
    mediaStoragePath,
    audioDurationMs,
  } = params;
  const chatIds = await fetchConversationChatIds(stylistId, userId);
  const payload = {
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
  };

  await Promise.all(
    chatIds.map((chatId) =>
      setDoc(doc(db, BOOKING_CHATS_COLLECTION, chatId, 'messages', messageId), payload, {
        merge: true,
      })
    )
  );
}

async function broadcastChatMetadataToConversation(params: {
  stylistId: string;
  userId: string;
  chat: Record<string, unknown>;
  senderRole: ChatSenderRole;
  type: ChatMessageType;
  text?: string | null;
}) {
  const { stylistId, userId, chat, senderRole, type, text } = params;
  const chatIds = await fetchConversationChatIds(stylistId, userId);
  const chatUpdates: Record<string, unknown> = {
    lastMessageText: previewForMessage(type, text ?? null),
    lastMessageType: type,
    lastMessageAt: serverTimestamp(),
    lastMessageSenderRole: senderRole,
    typingRole: null,
    typingUpdatedAt: null,
    updatedAt: serverTimestamp(),
    expiresAt: computeBookingChatExpiresAtTimestamp(),
  };
  if (senderRole === 'client') {
    chatUpdates.unreadForAdmin = ((chat.unreadForAdmin as number) || 0) + 1;
    chatUpdates.hiddenForAdmin = false;
    chatUpdates.hiddenForUser = false;
  } else {
    chatUpdates.unreadForUser = ((chat.unreadForUser as number) || 0) + 1;
    chatUpdates.hiddenForUser = false;
  }

  await Promise.all(
    chatIds.map((chatId) => updateDoc(bookingChatRef(chatId), chatUpdates).catch(() => {}))
  );
}

export async function assertCanSendMessage(chat: Record<string, unknown>, _senderRole: ChatSenderRole) {
  if (!chat) throw new Error('المحادثة غير موجودة');
  // No expiry / status gate — chat stays open for both parties.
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
  const { chat, senderId, senderRole, type, text, mediaUrl, mediaStoragePath, audioDurationMs } =
    params;
  const stylistId = String(chat.stylistId || '');
  const userId = String(chat.userId || '');
  if (!stylistId || !userId) {
    throw new Error('بيانات المحادثة غير مكتملة');
  }

  await ensureConversationChatsOpen(stylistId, userId);

  const messageId = doc(collection(db, BOOKING_CHATS_COLLECTION)).id;

  await broadcastMessageToConversation({
    stylistId,
    userId,
    messageId,
    senderId,
    senderRole,
    type,
    text,
    mediaUrl,
    mediaStoragePath,
    audioDurationMs,
  });

  await broadcastChatMetadataToConversation({
    stylistId,
    userId,
    chat,
    senderRole,
    type,
    text,
  });

  const canonicalId = buildClientChatId(stylistId, userId);
  const fns = getFunctions(undefined, 'us-central1');
  httpsCallable(fns, 'sendChatPushNotification')({
    bookingId: canonicalId,
    senderRole,
    senderId,
    messageId,
    messageType: type,
    messageText: text ?? null,
  }).catch((err) => {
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
  const resolvedMime =
    mimeType?.startsWith('image/') || mimeType?.startsWith('audio/')
      ? mimeType
      : ext === 'm4a'
        ? 'audio/m4a'
        : ext === 'png'
          ? 'image/png'
          : 'image/jpeg';
  const storageRef = ref(storage, path);

  if (resolvedMime.startsWith('audio/')) {
    return uploadChatAudioFile({ localUri: uri, storagePath: path });
  }

  const blob = await readUriAsUploadBlob(uri);
  await uploadBytes(storageRef, blob, { contentType: resolvedMime });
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
  recipientRole: ChatSenderRole,
  chat?: Record<string, unknown> | null
) {
  const visible =
    recipientRole === 'admin'
      ? filterMessagesForAdminView(messages, chat ?? null)
      : filterMessagesForClientView(messages, chat ?? null);
  const deliveredField = recipientRole === 'client' ? 'clientDeliveredAt' : 'adminDeliveredAt';
  const readField = recipientRole === 'client' ? 'clientReadAt' : 'adminReadAt';
  const batch = writeBatch(db);
  let count = 0;
  visible.forEach((msg) => {
    if (msg.senderRole === recipientRole || msg[readField]) return;
    const updates: Record<string, unknown> = { [readField]: serverTimestamp() };
    if (!msg[deliveredField]) updates[deliveredField] = serverTimestamp();
    batch.update(doc(db, BOOKING_CHATS_COLLECTION, bookingId, 'messages', msg.id as string), updates);
    count += 1;
  });
  if (count > 0) await batch.commit();
  const unreadField = recipientRole === 'client' ? 'unreadForUser' : 'unreadForAdmin';
  const currentUnread = Number(chat?.[unreadField]) || 0;
  if (count > 0 || currentUnread > 0) {
    await updateDoc(bookingChatRef(bookingId), { [unreadField]: 0 });
  }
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
