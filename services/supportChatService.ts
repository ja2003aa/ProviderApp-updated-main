import {
  addDoc,
  collection,
  doc,
  getDoc,
  increment,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { SupportCategory, SupportConversation } from '../lib/supportConversationUi';

export const PROVIDER_SOURCE_APP = 'provider' as const;
export const PROVIDER_SENDER_ROLE = 'provider' as const;

export type SupportMessage = {
  id: string;
  senderRole: 'provider' | 'admin' | 'customer';
  senderId: string;
  senderName?: string;
  text: string;
  createdAt?: unknown;
  isRead?: boolean;
};

export type CreateSupportConversationInput = {
  userId: string;
  userName: string;
  userPhone?: string;
  providerId: string;
  providerName: string;
  text: string;
  category: SupportCategory;
};

function conversationsRef() {
  return collection(db, 'supportConversations');
}

function messagesRef(conversationId: string) {
  return collection(db, 'supportConversations', conversationId, 'messages');
}

function trimSubject(text: string): string {
  const trimmed = text.trim();
  return trimmed.length > 80 ? `${trimmed.slice(0, 80)}…` : trimmed;
}

function mapConversation(id: string, data: Record<string, unknown>): SupportConversation {
  return { id, ...(data as Omit<SupportConversation, 'id'>) };
}

function mapMessage(id: string, data: Record<string, unknown>): SupportMessage {
  return { id, ...(data as Omit<SupportMessage, 'id'>) };
}

export async function createSupportConversation(
  input: CreateSupportConversationInput
): Promise<string> {
  const text = input.text.trim();
  if (!text) throw new Error('EMPTY_MESSAGE');

  const conversationRef = doc(conversationsRef());
  const conversationId = conversationRef.id;

  await setDoc(conversationRef, {
    sourceApp: PROVIDER_SOURCE_APP,
    userId: input.userId,
    userName: input.userName,
    userPhone: input.userPhone || '',
    providerId: input.providerId,
    providerName: input.providerName,
    subject: trimSubject(text),
    category: input.category,
    status: 'open',
    priority: 'normal',
    unreadCount: 1,
    unreadForUser: 0,
    lastMessage: text,
    lastMessageAt: serverTimestamp(),
    lastMessageSenderRole: PROVIDER_SENDER_ROLE,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    hiddenForUser: false,
    resolvedAt: null,
  });

  await addDoc(messagesRef(conversationId), {
    senderRole: PROVIDER_SENDER_ROLE,
    senderId: input.userId,
    senderName: input.userName || input.providerName || 'مزودة',
    text,
    createdAt: serverTimestamp(),
    isRead: false,
  });

  return conversationId;
}

export async function sendSupportMessage(params: {
  conversationId: string;
  senderId: string;
  senderName: string;
  text: string;
  conversation: Pick<SupportConversation, 'status'>;
}): Promise<void> {
  const text = params.text.trim();
  if (!text) throw new Error('EMPTY_MESSAGE');
  if (params.conversation.status === 'resolved' || params.conversation.status === 'closed') {
    throw new Error('CONVERSATION_CLOSED');
  }

  const conversationRef = doc(db, 'supportConversations', params.conversationId);

  await addDoc(messagesRef(params.conversationId), {
    senderRole: PROVIDER_SENDER_ROLE,
    senderId: params.senderId,
    senderName: params.senderName,
    text,
    createdAt: serverTimestamp(),
    isRead: false,
  });

  await updateDoc(conversationRef, {
    lastMessage: text,
    lastMessageAt: serverTimestamp(),
    lastMessageSenderRole: PROVIDER_SENDER_ROLE,
    unreadCount: increment(1),
    updatedAt: serverTimestamp(),
  });
}

export function subscribeUserSupportConversations(
  userId: string,
  onData: (conversations: SupportConversation[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const q = query(
    conversationsRef(),
    where('userId', '==', userId),
    where('sourceApp', '==', PROVIDER_SOURCE_APP)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((item) => mapConversation(item.id, item.data() as Record<string, unknown>))
        .filter((item) => item.hiddenForUser !== true);
      onData(list);
    },
    (error) => onError?.(error as Error)
  );
}

export function subscribeSupportConversation(
  conversationId: string,
  onData: (conversation: SupportConversation | null) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const conversationRef = doc(db, 'supportConversations', conversationId);
  return onSnapshot(
    conversationRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      onData(mapConversation(snapshot.id, snapshot.data() as Record<string, unknown>));
    },
    (error) => onError?.(error as Error)
  );
}

export function subscribeSupportMessages(
  conversationId: string,
  onData: (messages: SupportMessage[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const q = query(messagesRef(conversationId), orderBy('createdAt', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((item) =>
        mapMessage(item.id, item.data() as Record<string, unknown>)
      );
      onData(list);
    },
    (error) => onError?.(error as Error)
  );
}

export async function markSupportConversationReadForUser(conversationId: string): Promise<void> {
  const conversationRef = doc(db, 'supportConversations', conversationId);
  await updateDoc(conversationRef, {
    unreadForUser: 0,
    updatedAt: serverTimestamp(),
  });
}

export async function reopenSupportConversation(conversationId: string): Promise<void> {
  const conversationRef = doc(db, 'supportConversations', conversationId);
  await updateDoc(conversationRef, {
    status: 'open',
    resolvedAt: null,
    updatedAt: serverTimestamp(),
  });
}

export async function fetchProviderSupportContext(userId: string): Promise<{
  providerId: string;
  providerName: string;
  userName: string;
  userPhone: string;
}> {
  const userSnap = await getDoc(doc(db, 'users', userId));
  const userData = userSnap.exists() ? userSnap.data() : {};
  const providerId = String(userData.stylistId || userId);
  const userName = String(userData.name || userData.displayName || 'مزودة');
  const userPhone = String(userData.phone || userData.phoneNumber || '');

  let providerName = userName;
  const stylistSnap = await getDoc(doc(db, 'stylists', providerId));
  if (stylistSnap.exists()) {
    const stylistData = stylistSnap.data();
    providerName = String(stylistData.name || stylistData.businessName || providerName);
  }

  return { providerId, providerName, userName, userPhone };
}

export function isFirestoreIndexError(error: unknown): boolean {
  const message = String((error as Error)?.message || error || '');
  return message.includes('requires an index') || message.includes('failed-precondition');
}
