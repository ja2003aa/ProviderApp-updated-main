import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import {
  arabicSearchIncludes,
  normalizeArabicDigits,
  normalizeArabicSearchText,
} from '../arabicDigits';
import { db } from '../firebase';
import { BOOKING_CHATS_COLLECTION } from './bookingChatService';

export function normalizeChatSearchQuery(raw: string): string {
  return normalizeArabicSearchText(raw);
}

function digitsOnly(value: string): string {
  return normalizeArabicDigits(value).replace(/\D/g, '');
}

export function chatMatchesQuickSearch(
  chat: Record<string, unknown>,
  normalizedQuery: string
): boolean {
  if (!normalizedQuery) return true;

  const name = String(chat.clientName || '');
  const lastMessage = String(chat.lastMessageText || '');
  const phone = digitsOnly(String(chat.clientPhone || chat.clientPhoneE164 || ''));
  const queryDigits = digitsOnly(normalizedQuery);

  if (arabicSearchIncludes(name, normalizedQuery)) return true;
  if (arabicSearchIncludes(lastMessage, normalizedQuery)) return true;
  if (queryDigits.length >= 3 && phone.includes(queryDigits)) return true;

  return false;
}

export async function enrichSalonChatsWithClientPhones(
  stylistId: string,
  chats: Record<string, unknown>[]
): Promise<Record<string, unknown>[]> {
  if (!stylistId || chats.length === 0) return chats;

  try {
    const snap = await getDocs(
      query(collection(db, 'clients'), where('stylistId', '==', stylistId))
    );
    const phoneByUserId = new Map<string, string>();
    snap.forEach((docSnap) => {
      const data = docSnap.data() as { userId?: string | null; phoneE164?: string | null };
      const userId = typeof data.userId === 'string' ? data.userId : '';
      const phone = typeof data.phoneE164 === 'string' ? data.phoneE164 : '';
      if (userId && phone) phoneByUserId.set(userId, phone);
    });

    return chats.map((chat) => {
      const userId = typeof chat.userId === 'string' ? chat.userId : '';
      const clientPhone =
        (userId && phoneByUserId.get(userId)) ||
        (typeof chat.clientPhone === 'string' ? chat.clientPhone : null);
      return clientPhone ? { ...chat, clientPhone } : chat;
    });
  } catch {
    return chats;
  }
}

export async function findChatIdsMatchingMessageHistory(
  chatIds: string[],
  normalizedQuery: string,
  maxMessagesPerChat = 250,
  batchSize = 5
): Promise<Set<string>> {
  const matches = new Set<string>();
  if (!normalizedQuery || chatIds.length === 0) return matches;

  for (let index = 0; index < chatIds.length; index += batchSize) {
    const batch = chatIds.slice(index, index + batchSize);
    await Promise.all(
      batch.map(async (chatId) => {
        try {
          const snap = await getDocs(
            query(
              collection(db, BOOKING_CHATS_COLLECTION, chatId, 'messages'),
              limit(maxMessagesPerChat)
            )
          );
          const found = snap.docs.some((docSnap) => {
            const data = docSnap.data() as { type?: string; text?: string | null };
            if (data.type !== 'text') return false;
            return arabicSearchIncludes(String(data.text || ''), normalizedQuery);
          });
          if (found) matches.add(chatId);
        } catch {
          // ignore per-chat search failures
        }
      })
    );
  }

  return matches;
}
