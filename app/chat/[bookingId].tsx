import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  Text,
  View,
} from 'react-native';
import BookingChatComposer from '../../components/chat/BookingChatComposer';
import BookingChatHeader from '../../components/chat/BookingChatHeader';
import ChatAudioMessageBubble from '../../components/chat/ChatAudioMessageBubble';
import { ChatMessageImage } from '../../components/chat/ChatMessageImage';
import { useAuth } from '../../context/AuthContext';
import { useBookingChatRecorder } from '../../hooks/useBookingChatRecorder';
import { usePermissions } from '../../hooks/usePermissions';
import { useProviderBookingChat } from '../../hooks/useProviderBookingChat';
import {
  clearTypingState,
  enrichSalonChatsForAdmin,
  filterMessagesForAdminView,
  getMessageReceiptStatus,
  isOtherPartyTyping,
  markMessagesRead,
  reopenBookingChatForAdmin,
  resolveChatDocumentId,
  sendAudioMessage,
  sendImageMessage,
  sendTextMessage,
  setTypingState,
} from '../../lib/chat/bookingChatService';
import { isBookingChatExpired } from '../../lib/chat/bookingChatExpiry';
import { formatAppTime } from '../../lib/utils';
import { normalizeAvatarColorIndex } from '../../lib/avatar/personAvatar';
import { bookingChatScreenStyles as styles, bubbleAlignStyle } from '../../lib/chat/bookingChatScreenStyles';
import { useChatScreenLayout } from '../../lib/chat/useChatScreenLayout';
import { DesignSystem } from '../../utils/designSystem';

const VIEWER_ROLE = 'admin' as const;
const PURPLE = DesignSystem.colors.primary;
const TYPING_WRITE_MS = 1500;
const RECEIPT_DEBOUNCE_MS = 400;

function formatMessageTime(createdAt: unknown) {
  if (!createdAt) return '';
  const d =
    typeof (createdAt as { toDate?: () => Date })?.toDate === 'function'
      ? (createdAt as { toDate: () => Date }).toDate()
      : new Date(createdAt as string | number);
  return formatAppTime(d);
}

function ProviderChatMessageBubble({ item }: { item: Record<string, unknown> }) {
  const mine = item.senderRole === VIEWER_ROLE;
  const receipt = mine ? getMessageReceiptStatus(item, VIEWER_ROLE) : null;

  return (
    <View style={styles.bubbleRow}>
      <View
        style={[
          styles.bubble,
          mine ? styles.bubbleMine : styles.bubbleTheirs,
          item.type === 'audio' && styles.bubbleAudio,
          bubbleAlignStyle(mine),
        ]}
      >
        {item.type === 'image' && item.mediaUrl ? (
          <ChatMessageImage uri={String(item.mediaUrl)} style={styles.image} />
        ) : null}
        {item.type === 'text' ? (
          <Text style={[styles.msg, mine && styles.msgMine]}>{String(item.text)}</Text>
        ) : null}
        {item.type === 'audio' ? (
          <ChatAudioMessageBubble
            messageId={item.id ? String(item.id) : null}
            mediaUrl={item.mediaUrl ? String(item.mediaUrl) : null}
            mediaStoragePath={item.mediaStoragePath ? String(item.mediaStoragePath) : null}
            durationMs={Number(item.audioDurationMs) || null}
            mine={mine}
            accentColor={PURPLE}
          />
        ) : null}
        <View style={[styles.metaRow, !mine && styles.metaRowTheirs]}>
          <Text style={[styles.metaTime, !mine && styles.metaTimeTheirs]}>
            {formatMessageTime(item.createdAt)}
          </Text>
          {mine && receipt ? (
            <Ionicons
              name={receipt === 'read' ? 'checkmark-done' : 'checkmark'}
              size={14}
              color={PURPLE}
            />
          ) : null}
        </View>
      </View>
    </View>
  );
}

const MemoProviderChatMessageBubble = React.memo(ProviderChatMessageBubble);

function guessCanonicalChatId(routeId: string) {
  if (routeId.startsWith('client_')) return routeId;
  const parts = routeId.split('_');
  if (parts.length >= 3 && parts[0] === 'client') return routeId;
  return null;
}

export default function ProviderBookingChatScreen() {
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const routeId = Array.isArray(bookingId) ? bookingId[0] : bookingId;
  const router = useRouter();
  const { user, firebaseUser } = useAuth();
  const { isAdmin } = usePermissions();
  const layout = useChatScreenLayout();
  const [resolvedChatId, setResolvedChatId] = useState<string | null>(() =>
    routeId ? guessCanonicalChatId(routeId) : null
  );
  const [displayChat, setDisplayChat] = useState<Record<string, unknown> | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [topOverlayHeight, setTopOverlayHeight] = useState(0);
  const [bottomOverlayHeight, setBottomOverlayHeight] = useState(0);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const listRef = useRef<FlatList>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingWriteAt = useRef(0);
  const receiptTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const {
    chat,
    messages,
    ready,
    hasMoreOlder,
    loadingOlder,
    loadOlderMessages,
  } = useProviderBookingChat(resolvedChatId);

  const listContentStyle = useMemo(
    () => ({
      paddingTop: topOverlayHeight + 6,
      paddingBottom: bottomOverlayHeight + 8 + keyboardHeight,
      flexGrow: 1 as const,
    }),
    [topOverlayHeight, bottomOverlayHeight, keyboardHeight]
  );

  const activeChat = displayChat || chat;
  const expired = isBookingChatExpired(activeChat?.expiresAt as { toMillis?: () => number });

  const visibleMessages = useMemo(
    () => filterMessagesForAdminView(messages, activeChat),
    [activeChat, messages]
  );
  const displayMessages = useMemo(
    () => [...visibleMessages].reverse(),
    [visibleMessages]
  );

  useEffect(() => {
    const subShow = Keyboard.addListener('keyboardDidShow', (e) => {
      const h = e?.endCoordinates?.height || 0;
      setKeyboardHeight(h);

      // Keep the latest message visible above the keyboard.
      setTimeout(() => {
        listRef.current?.scrollToOffset?.({ offset: 0, animated: true });
      }, 50);
    });

    const subHide = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
    });

    return () => {
      subShow.remove();
      subHide.remove();
    };
  }, []);

  useEffect(() => {
    if (!isAdmin) {
      Alert.alert('غير مسموح', 'المحادثات لمديرة الصالون فقط.');
      router.back();
    }
  }, [isAdmin, router]);

  useEffect(() => {
    if (!routeId) return undefined;
    const immediate = guessCanonicalChatId(routeId);
    if (immediate) {
      setResolvedChatId(immediate);
      reopenBookingChatForAdmin(immediate).catch(() => {});
    }

    let cancelled = false;
    resolveChatDocumentId(routeId)
      .then((chatId) => {
        if (cancelled) return;
        setResolvedChatId(chatId);
        reopenBookingChatForAdmin(chatId).catch(() => {});
      })
      .catch(() => {
        if (!cancelled && routeId) setResolvedChatId(routeId);
      });

    return () => {
      cancelled = true;
    };
  }, [routeId]);

  useEffect(() => {
    if (!chat) return;
    const name = typeof chat.clientName === 'string' ? chat.clientName.trim() : '';
    const colorIndex = normalizeAvatarColorIndex(chat.clientAvatarColorIndex);
    if (name && colorIndex !== null) {
      setDisplayChat(chat);
      return;
    }
    enrichSalonChatsForAdmin([chat])
      .then((rows) => setDisplayChat(rows[0] ?? chat))
      .catch(() => setDisplayChat(chat));
  }, [chat]);

  useEffect(() => {
    if (!resolvedChatId || !visibleMessages.length) return undefined;

    if (receiptTimer.current) clearTimeout(receiptTimer.current);
    receiptTimer.current = setTimeout(() => {
      markMessagesRead(resolvedChatId, visibleMessages, VIEWER_ROLE, activeChat).catch(() => {});
    }, RECEIPT_DEBOUNCE_MS);

    return () => {
      if (receiptTimer.current) clearTimeout(receiptTimer.current);
    };
  }, [activeChat, resolvedChatId, visibleMessages]);

  const uid = firebaseUser?.uid || user?.id;

  const { isRecording, micPressableProps, micAvailable } = useBookingChatRecorder({
    disabled: expired || sending || !activeChat || !uid,
    onSendAudio: async ({ localUri, durationMs }) => {
      if (!activeChat || !resolvedChatId || !uid) return;
      await sendAudioMessage({
        bookingId: resolvedChatId,
        chat: activeChat,
        senderId: uid,
        senderRole: VIEWER_ROLE,
        localUri,
        durationMs,
      });
    },
  });

  const handleSend = async () => {
    if (!text.trim() || !activeChat || !resolvedChatId || !uid) return;
    setSending(true);
    try {
      await sendTextMessage({
        bookingId: resolvedChatId,
        chat: activeChat,
        senderId: uid,
        senderRole: VIEWER_ROLE,
        text,
      });
      setText('');
      await clearTypingState(resolvedChatId);
    } catch (e: unknown) {
      Alert.alert('تعذر الإرسال', e instanceof Error ? e.message : '');
    } finally {
      setSending(false);
    }
  };

  const handlePickImage = useCallback(async () => {
    if (!activeChat || !resolvedChatId || expired || !uid) return;
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85,
    });
    if (r.canceled || !r.assets[0]) return;
    setSending(true);
    try {
      await sendImageMessage({
        bookingId: resolvedChatId,
        chat: activeChat,
        senderId: uid,
        senderRole: VIEWER_ROLE,
        localUri: r.assets[0].uri,
        mimeType: r.assets[0].mimeType || 'image/jpeg',
        fileSize: r.assets[0].fileSize,
      });
    } catch (e: unknown) {
      Alert.alert('خطأ', e instanceof Error ? e.message : '');
    } finally {
      setSending(false);
    }
  }, [activeChat, expired, resolvedChatId, uid]);

  const onChangeText = useCallback(
    (value: string) => {
      setText(value);
      if (!resolvedChatId || expired) return;

      const now = Date.now();
      if (now - lastTypingWriteAt.current >= TYPING_WRITE_MS) {
        lastTypingWriteAt.current = now;
        setTypingState(resolvedChatId, VIEWER_ROLE).catch(() => {});
      }

      if (typingTimer.current) clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => {
        clearTypingState(resolvedChatId).catch(() => {});
      }, 2000);
    },
    [expired, resolvedChatId]
  );

  const renderItem = useCallback(
    ({ item }: { item: Record<string, unknown> }) => (
      <MemoProviderChatMessageBubble item={item} />
    ),
    []
  );

  const handleLoadOlder = useCallback(() => {
    if (hasMoreOlder && !loadingOlder) {
      loadOlderMessages();
    }
  }, [hasMoreOlder, loadOlderMessages, loadingOlder]);

  const listFooter = useMemo(() => {
    if (!loadingOlder) return null;
    return (
      <View style={styles.bubbleRow}>
        <ActivityIndicator color={PURPLE} size="small" />
      </View>
    );
  }, [loadingOlder]);

  if (!uid) return null;

  if (!resolvedChatId || !ready) {
    return (
      <View style={styles.safe}>
        <ActivityIndicator style={{ flex: 1 }} color={PURPLE} />
      </View>
    );
  }

  return (
    <View style={styles.safe}>
      <StatusBar style="dark" translucent backgroundColor="transparent" />

      <View style={styles.chatRoot}>
        <FlatList
          ref={listRef}
          inverted
          style={styles.chatList}
          data={displayMessages}
          keyExtractor={(m) => String(m.id)}
          renderItem={renderItem}
          contentContainerStyle={[
            listContentStyle,
            { paddingHorizontal: layout.paddingHorizontal },
          ]}
          showsVerticalScrollIndicator={false}
          initialNumToRender={15}
          maxToRenderPerBatch={10}
          windowSize={7}
          removeClippedSubviews={Platform.OS === 'android'}
          onEndReached={handleLoadOlder}
          onEndReachedThreshold={0.15}
          ListFooterComponent={listFooter}
          maintainVisibleContentPosition={
            Platform.OS === 'ios' ? { minIndexForVisible: 0, autoscrollToTopThreshold: 80 } : undefined
          }
        />

        <View
          style={styles.chatOverlayTop}
          pointerEvents="box-none"
          needsOffscreenAlphaCompositing={Platform.OS === 'ios'}
          onLayout={(e) => setTopOverlayHeight(e.nativeEvent.layout.height)}
        >
          <BookingChatHeader
            title={String(activeChat?.clientName || 'عميلة')}
            avatarUrl={
              typeof activeChat?.clientAvatarUrl === 'string' ? activeChat.clientAvatarUrl : null
            }
            avatarSeed={typeof activeChat?.userId === 'string' ? activeChat.userId : undefined}
            avatarColorIndex={
              typeof activeChat?.clientAvatarColorIndex === 'number'
                ? activeChat.clientAvatarColorIndex
                : null
            }
            headerStyle={layout.headerStyle}
          />

          {isOtherPartyTyping(activeChat, VIEWER_ROLE) ? (
            <Text style={[styles.typing, layout.bannerStyle]}>يكتب الآن...</Text>
          ) : null}

          {isRecording ? (
            <View style={[styles.recordingBanner, layout.bannerStyle]}>
              <Text style={styles.recordingText}>جاري التسجيل... ارفعي إصبعك للإرسال</Text>
            </View>
          ) : null}
        </View>

        <KeyboardAvoidingView
          style={styles.chatOverlayBottom}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={0}
          pointerEvents="box-none"
          needsOffscreenAlphaCompositing={Platform.OS === 'ios'}
          onLayout={(e) => setBottomOverlayHeight(e.nativeEvent.layout.height)}
        >
          <BookingChatComposer
            text={text}
            onChangeText={onChangeText}
            onSend={handleSend}
            onPickImage={handlePickImage}
            micPressableProps={micPressableProps}
            showMic={micAvailable !== false}
            isRecording={isRecording}
            sending={sending}
            expired={expired}
            composerStyle={layout.composerStyle}
          />
        </KeyboardAvoidingView>
      </View>
    </View>
  );
}
