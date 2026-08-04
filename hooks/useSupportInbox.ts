import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  isFirestoreIndexError,
  subscribeUserSupportConversations,
} from '../services/supportChatService';
import {
  getTotalUnreadForUser,
  sortSupportConversations,
  type SupportConversation,
} from '../lib/supportConversationUi';

type UseSupportInboxResult = {
  conversations: SupportConversation[];
  loading: boolean;
  error: string | null;
  needsIndex: boolean;
  unreadCount: number;
  refresh: () => void;
};

export function useSupportInbox(): UseSupportInboxResult {
  const { firebaseUser, user } = useAuth();
  const uid = firebaseUser?.uid || user?.id || '';
  const [conversations, setConversations] = useState<SupportConversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [needsIndex, setNeedsIndex] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (!uid) {
      setConversations([]);
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    setError(null);
    setNeedsIndex(false);

    const unsubscribe = subscribeUserSupportConversations(
      uid,
      (list) => {
        setConversations(sortSupportConversations(list));
        setLoading(false);
        setError(null);
        setNeedsIndex(false);
      },
      (err) => {
        setLoading(false);
        if (isFirestoreIndexError(err)) {
          setNeedsIndex(true);
          setError('جاري إعداد الفهرس. حاولي مرة أخرى بعد دقائق.');
        } else {
          setError(err.message || 'تعذّر تحميل محادثات الدعم');
        }
      }
    );

    return unsubscribe;
  }, [uid, retryKey]);

  return {
    conversations,
    loading,
    error,
    needsIndex,
    unreadCount: getTotalUnreadForUser(conversations),
    refresh: () => setRetryKey((value) => value + 1),
  };
}
