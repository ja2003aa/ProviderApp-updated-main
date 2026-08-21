import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  clearTypingState,
  fetchOlderBookingMessages,
  subscribeBookingChat,
  subscribeBookingMessagesRecent,
} from '../lib/chat/bookingChatService';

function messageSortKey(message: Record<string, unknown>) {
  const createdAt = message?.createdAt as { toMillis?: () => number } | number | undefined;
  if (typeof createdAt === 'object' && createdAt && typeof createdAt.toMillis === 'function') {
    return createdAt.toMillis();
  }
  if (typeof createdAt === 'number') return createdAt;
  return 0;
}

function mergeMessagesById(
  olderMessages: Record<string, unknown>[],
  recentMessages: Record<string, unknown>[]
) {
  const merged = new Map<string, Record<string, unknown>>();
  olderMessages.forEach((message) => merged.set(String(message.id), message));
  recentMessages.forEach((message) => merged.set(String(message.id), message));
  return Array.from(merged.values()).sort((a, b) => messageSortKey(a) - messageSortKey(b));
}

export function useProviderBookingChat(resolvedChatId: string | null) {
  const [chat, setChat] = useState<Record<string, unknown> | null>(null);
  const [recentMessages, setRecentMessages] = useState<Record<string, unknown>[]>([]);
  const [olderMessages, setOlderMessages] = useState<Record<string, unknown>[]>([]);
  const [hasMoreOlder, setHasMoreOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [ready, setReady] = useState(false);

  const messages = useMemo(
    () => mergeMessagesById(olderMessages, recentMessages),
    [olderMessages, recentMessages]
  );

  useEffect(() => {
    if (!resolvedChatId) {
      setChat(null);
      setRecentMessages([]);
      setOlderMessages([]);
      setHasMoreOlder(false);
      setReady(false);
      return undefined;
    }

    let cancelled = false;
    setChat(null);
    setRecentMessages([]);
    setOlderMessages([]);
    setHasMoreOlder(false);
    setReady(false);

    const unsubChat = subscribeBookingChat(
      resolvedChatId,
      (data) => {
        if (!cancelled) {
          setChat(data);
          setReady(true);
        }
      },
      (error) => console.error('[useProviderBookingChat] chat:', error)
    );
    const unsubMessages = subscribeBookingMessagesRecent(
      resolvedChatId,
      (rows, mightHaveMore) => {
        if (cancelled) return;
        setRecentMessages(rows);
        setHasMoreOlder(mightHaveMore);
        setReady(true);
      },
      (error) => console.error('[useProviderBookingChat] messages:', error)
    );

    return () => {
      cancelled = true;
      unsubChat();
      unsubMessages();
      clearTypingState(resolvedChatId).catch(() => {});
    };
  }, [resolvedChatId]);

  const loadOlderMessages = useCallback(async () => {
    if (!resolvedChatId || loadingOlder || !hasMoreOlder || messages.length === 0) return;
    const oldest = messages[0];
    if (!oldest?.createdAt) return;

    setLoadingOlder(true);
    try {
      const { messages: fetched, hasMore } = await fetchOlderBookingMessages(
        resolvedChatId,
        oldest.createdAt
      );
      if (fetched.length === 0) {
        setHasMoreOlder(false);
        return;
      }
      setOlderMessages((prev) => mergeMessagesById(fetched, prev));
      setHasMoreOlder(hasMore);
    } catch (error) {
      console.warn('[useProviderBookingChat] loadOlder failed:', error);
    } finally {
      setLoadingOlder(false);
    }
  }, [hasMoreOlder, loadingOlder, messages, resolvedChatId]);

  return {
    chat,
    messages,
    ready,
    hasMoreOlder,
    loadingOlder,
    loadOlderMessages,
  };
}
