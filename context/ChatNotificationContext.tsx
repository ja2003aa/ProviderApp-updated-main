import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as Notifications from 'expo-notifications';
import { useAuth } from './AuthContext';
import { usePermissions } from '../hooks/usePermissions';
import { enrichSalonChatsWithClientPhones } from '../lib/chat/chatInboxSearch';
import {
  subscribeSalonBookingChats,
  getAdminUnreadCount,
  enrichSalonChatsForAdmin,
} from '../lib/chat/bookingChatService';

type ChatRow = Record<string, unknown>;

type ChatNotificationContextType = {
  /** عدد المحادثات غير المقروءة (ليست مجموع الرسائل) */
  unreadChatsCount: number;
  unreadMap: Record<string, number>;
  chats: ChatRow[];
  chatsLoading: boolean;
  reloadChats: () => void;
};

const ChatNotificationContext = createContext<ChatNotificationContextType>({
  unreadChatsCount: 0,
  unreadMap: {},
  chats: [],
  chatsLoading: false,
  reloadChats: () => {},
});

export const useChatNotifications = () => useContext(ChatNotificationContext);

const LIVE_CHAT_FIELDS = [
  'lastMessageText',
  'lastMessageAt',
  'lastMessageType',
  'unreadForAdmin',
  'typingRole',
  'typingUpdatedAt',
  'hiddenForAdmin',
  'expiresAt',
  'updatedAt',
] as const;

function chatIdentityKey(rows: ChatRow[]) {
  return rows
    .map((row) => String(row.id))
    .sort()
    .join('|');
}

function needsProfileEnrichment(row: ChatRow) {
  const name = typeof row.clientName === 'string' ? row.clientName.trim() : '';
  const colorIndex = row.clientAvatarColorIndex;
  return !name || colorIndex === undefined || colorIndex === null;
}

function mergeLiveChatFields(previous: ChatRow, incoming: ChatRow) {
  const merged: ChatRow = { ...previous, ...incoming };
  LIVE_CHAT_FIELDS.forEach((field) => {
    if (incoming[field] !== undefined) {
      merged[field] = incoming[field];
    }
  });
  return merged;
}

export function ChatNotificationProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { isAdmin } = usePermissions();
  const [unreadChatsCount, setUnreadChatsCount] = useState(0);
  const [unreadMap, setUnreadMap] = useState<Record<string, number>>({});
  const [chats, setChats] = useState<ChatRow[]>([]);
  const [chatsLoading, setChatsLoading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const previousUnreadMap = useRef<Record<string, number>>({});
  const isFirstLoad = useRef(true);
  const enrichedIdentityRef = useRef('');
  const enrichedChatsRef = useRef<ChatRow[]>([]);

  const reloadChats = useCallback(() => {
    enrichedIdentityRef.current = '';
    setReloadKey((key) => key + 1);
  }, []);

  useEffect(() => {
    if (!isAdmin || !user?.stylistId) {
      setUnreadChatsCount(0);
      setUnreadMap({});
      setChats([]);
      setChatsLoading(false);
      enrichedIdentityRef.current = '';
      enrichedChatsRef.current = [];
      return undefined;
    }

    setChatsLoading(true);
    let cancelled = false;

    const unsub = subscribeSalonBookingChats(user.stylistId, (rows) => {
      if (cancelled) return;

      let chatsWithUnread = 0;
      const currentUnreadMap: Record<string, number> = {};

      rows.forEach((chat) => {
        const id = String(chat.id);
        const unreadForAdmin = getAdminUnreadCount(chat);
        if (unreadForAdmin > 0) chatsWithUnread += 1;
        currentUnreadMap[id] = unreadForAdmin;

        const prevUnread = previousUnreadMap.current[id] || 0;
        if (unreadForAdmin > prevUnread && !isFirstLoad.current) {
          const clientName = chat.clientName ? String(chat.clientName) : 'عميلة';
          const lastMsg = chat.lastMessageText ? String(chat.lastMessageText) : 'رسالة جديدة';

          Notifications.scheduleNotificationAsync({
            content: {
              title: `رسالة من ${clientName}`,
              body: lastMsg,
              sound: 'default',
            },
            trigger: null,
          });
        }
      });

      previousUnreadMap.current = currentUnreadMap;
      setUnreadMap(currentUnreadMap);
      setUnreadChatsCount(chatsWithUnread);

      if (isFirstLoad.current) {
        isFirstLoad.current = false;
      }

      const identity = chatIdentityKey(rows);
      const hasMissingProfiles = rows.some(needsProfileEnrichment);
      const canMergeLive =
        enrichedIdentityRef.current === identity &&
        enrichedChatsRef.current.length > 0 &&
        !hasMissingProfiles;

      if (canMergeLive) {
        const merged = enrichedChatsRef.current
          .map((previous) => {
            const incoming = rows.find((row) => String(row.id) === String(previous.id));
            return incoming ? mergeLiveChatFields(previous, incoming) : previous;
          })
          .filter((row) => rows.some((incoming) => String(incoming.id) === String(row.id)));

        rows.forEach((incoming) => {
          if (!merged.some((row) => String(row.id) === String(incoming.id))) {
            merged.push(incoming);
          }
        });

        enrichedChatsRef.current = merged;
        setChats(merged);
        setChatsLoading(false);
        return;
      }

      enrichSalonChatsForAdmin(rows)
        .then((enriched) => enrichSalonChatsWithClientPhones(user.stylistId!, enriched))
        .then((enriched) => {
          if (cancelled) return;
          enrichedIdentityRef.current = identity;
          enrichedChatsRef.current = enriched;
          setChats(enriched);
          setChatsLoading(false);
        })
        .catch(() => {
          if (cancelled) return;
          enrichedIdentityRef.current = identity;
          enrichedChatsRef.current = rows;
          setChats(rows);
          setChatsLoading(false);
        });
    });

    return () => {
      cancelled = true;
      unsub();
    };
  }, [isAdmin, reloadKey, user?.stylistId]);

  const value = useMemo(
    () => ({
      unreadChatsCount,
      unreadMap,
      chats,
      chatsLoading,
      reloadChats,
    }),
    [chats, chatsLoading, reloadChats, unreadChatsCount, unreadMap]
  );

  return (
    <ChatNotificationContext.Provider value={value}>{children}</ChatNotificationContext.Provider>
  );
}
