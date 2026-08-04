import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import * as Notifications from 'expo-notifications';
import { useAuth } from './AuthContext';
import { usePermissions } from '../hooks/usePermissions';
import { subscribeSalonBookingChats, getAdminUnreadCount } from '../lib/chat/bookingChatService';

type ChatNotificationContextType = {
  /** عدد المحادثات غير المقروءة (ليست مجموع الرسائل) */
  unreadChatsCount: number;
  unreadMap: Record<string, number>;
};

const ChatNotificationContext = createContext<ChatNotificationContextType>({
  unreadChatsCount: 0,
  unreadMap: {},
});

export const useChatNotifications = () => useContext(ChatNotificationContext);

export function ChatNotificationProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { isAdmin } = usePermissions();
  const [unreadChatsCount, setUnreadChatsCount] = useState(0);
  const [unreadMap, setUnreadMap] = useState<Record<string, number>>({});
  const previousUnreadMap = useRef<Record<string, number>>({});
  const isFirstLoad = useRef(true);

  useEffect(() => {
    if (!isAdmin || !user?.stylistId) {
      setUnreadChatsCount(0);
      setUnreadMap({});
      return undefined;
    }

    const unsub = subscribeSalonBookingChats(user.stylistId, (rows) => {
      let chatsWithUnread = 0;
      const currentUnreadMap: Record<string, number> = {};

      rows.forEach((chat) => {
        const id = String(chat.id);
        const unreadForAdmin = getAdminUnreadCount(chat);
        if (unreadForAdmin > 0) chatsWithUnread += 1;
        currentUnreadMap[id] = unreadForAdmin;

        const prevUnread = previousUnreadMap.current[id] || 0;

        // If this chat has more unread messages than before, and it's not the initial data load
        if (unreadForAdmin > prevUnread && !isFirstLoad.current) {
          const clientName = chat.clientName ? String(chat.clientName) : 'عميلة';
          const lastMsg = chat.lastMessageText ? String(chat.lastMessageText) : 'رسالة جديدة';
          
          Notifications.scheduleNotificationAsync({
            content: {
              title: `رسالة من ${clientName}`,
              body: lastMsg,
              sound: 'default',
            },
            trigger: null, // show immediately
          });
        }
      });

      previousUnreadMap.current = currentUnreadMap;
      setUnreadMap(currentUnreadMap);
      setUnreadChatsCount(chatsWithUnread);

      if (isFirstLoad.current) {
        isFirstLoad.current = false;
      }
    });

    return unsub;
  }, [isAdmin, user?.stylistId]);

  return (
    <ChatNotificationContext.Provider value={{ unreadChatsCount, unreadMap }}>
      {children}
    </ChatNotificationContext.Provider>
  );
}
