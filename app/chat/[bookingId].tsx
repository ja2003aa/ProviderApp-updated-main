import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Text,
  View,
} from 'react-native';
import BookingChatComposer from '../../components/chat/BookingChatComposer';
import BookingChatHeader from '../../components/chat/BookingChatHeader';
import { ChatGlassBar } from '../../components/chat/ChatGlassBar';
import { useAuth } from '../../context/AuthContext';
import { useBookingChatRecorder } from '../../hooks/useBookingChatRecorder';
import { usePermissions } from '../../hooks/usePermissions';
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
  subscribeBookingChat,
  subscribeBookingMessages,
} from '../../lib/chat/bookingChatService';
import { isBookingChatExpired } from '../../lib/chat/bookingChatExpiry';
import { normalizeAvatarColorIndex } from '../../lib/avatar/personAvatar';
import { bookingChatScreenStyles as styles, bubbleAlignStyle } from '../../lib/chat/bookingChatScreenStyles';
import { useChatScreenLayout } from '../../lib/chat/useChatScreenLayout';
import { DesignSystem } from '../../utils/designSystem';

const VIEWER_ROLE = 'admin' as const;
const PURPLE = DesignSystem.colors.primary;

function formatMessageTime(createdAt: unknown) {
  if (!createdAt) return '';
  const d =
    typeof (createdAt as { toDate?: () => Date })?.toDate === 'function'
      ? (createdAt as { toDate: () => Date }).toDate()
      : new Date(createdAt as string | number);
  return new Intl.DateTimeFormat('ar-SA-u-nu-latn', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export default function ProviderBookingChatScreen() {
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const routeId = Array.isArray(bookingId) ? bookingId[0] : bookingId;
  const router = useRouter();
  const { user, firebaseUser } = useAuth();
  const { isAdmin } = usePermissions();
  const layout = useChatScreenLayout();
  const [resolvedChatId, setResolvedChatId] = useState<string | null>(null);
  const [chat, setChat] = useState<Record<string, unknown> | null>(null);
  const [messages, setMessages] = useState<Record<string, unknown>[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [topOverlayHeight, setTopOverlayHeight] = useState(0);
  const [bottomOverlayHeight, setBottomOverlayHeight] = useState(0);
  const listRef = useRef<FlatList>(null);

  const listContentStyle = useMemo(
    () => ({
      paddingTop: topOverlayHeight + 6,
      paddingBottom: bottomOverlayHeight + 8,
      flexGrow: 1 as const,
    }),
    [topOverlayHeight, bottomOverlayHeight]
  );

  const expired = isBookingChatExpired(chat?.expiresAt as { toMillis?: () => number });

  const visibleMessages = useMemo(
    () => filterMessagesForAdminView(messages, chat),
    [messages, chat]
  );

  useEffect(() => {
    if (!isAdmin) {
      Alert.alert('غير مسموح', 'المحادثات لمديرة الصالون فقط.');
      router.back();
    }
  }, [isAdmin, router]);

  useEffect(() => {
    if (!routeId) return undefined;
    let cancelled = false;
    setLoading(true);
    resolveChatDocumentId(routeId)
      .then((chatId) => {
        if (!cancelled) {
          setResolvedChatId(chatId);
          reopenBookingChatForAdmin(chatId).catch(() => {});
        }
      })
      .catch(() => {
        if (!cancelled) setResolvedChatId(routeId);
      });
    return () => {
      cancelled = true;
    };
  }, [routeId]);

  useEffect(() => {
    if (!resolvedChatId) return undefined;
    const unsubChat = subscribeBookingChat(resolvedChatId, (data) => {
      if (!data) {
        setChat(null);
        setLoading(false);
        return;
      }
      const applyChat = (row: Record<string, unknown> | null) => {
        setChat(row);
        setLoading(false);
      };
      const name = typeof data.clientName === 'string' ? data.clientName.trim() : '';
      const colorIndex = normalizeAvatarColorIndex(data.clientAvatarColorIndex);
      if (name && colorIndex !== null) {
        applyChat(data);
        return;
      }
      enrichSalonChatsForAdmin([data])
        .then((rows) => applyChat(rows[0] ?? data))
        .catch(() => applyChat(data));
    });
    const unsubMsgs = subscribeBookingMessages(resolvedChatId, setMessages);
    return () => {
      unsubChat();
      unsubMsgs();
      clearTypingState(resolvedChatId).catch(() => {});
    };
  }, [resolvedChatId, router]);

  useEffect(() => {
    if (resolvedChatId && visibleMessages.length) {
      markMessagesRead(resolvedChatId, visibleMessages, VIEWER_ROLE, chat).catch(() => {});
    }
  }, [resolvedChatId, visibleMessages, chat]);

  const uid = firebaseUser?.uid || user?.id;

  const { isRecording, micPressableProps, micAvailable } = useBookingChatRecorder({
    disabled: expired || sending || !chat || !uid,
    onSendAudio: async ({ localUri, durationMs }) => {
      if (!chat || !resolvedChatId || !uid) return;
      await sendAudioMessage({
        bookingId: resolvedChatId,
        chat,
        senderId: uid,
        senderRole: VIEWER_ROLE,
        localUri,
        durationMs,
      });
    },
  });

  const handleSend = async () => {
    if (!text.trim() || !chat || !resolvedChatId || !uid) return;
    setSending(true);
    try {
      await sendTextMessage({
        bookingId: resolvedChatId,
        chat,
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
    if (!chat || !resolvedChatId || expired || !uid) return;
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85,
    });
    if (r.canceled || !r.assets[0]) return;
    setSending(true);
    try {
      await sendImageMessage({
        bookingId: resolvedChatId,
        chat,
        senderId: uid,
        senderRole: VIEWER_ROLE,
        localUri: r.assets[0].uri,
        fileSize: r.assets[0].fileSize,
      });
    } catch (e: unknown) {
      Alert.alert('خطأ', e instanceof Error ? e.message : '');
    } finally {
      setSending(false);
    }
  }, [chat, expired, resolvedChatId, uid]);

  const renderItem = ({ item }: { item: Record<string, unknown> }) => {
    const mine = item.senderRole === VIEWER_ROLE;
    const receipt = mine ? getMessageReceiptStatus(item, VIEWER_ROLE) : null;
    return (
      <View style={styles.bubbleRow}>
        <View
          style={[
            styles.bubble,
            mine ? styles.bubbleMine : styles.bubbleTheirs,
            bubbleAlignStyle(mine),
          ]}
        >
          {item.type === 'image' && item.mediaUrl ? (
            <Image source={{ uri: String(item.mediaUrl) }} style={styles.image} resizeMode="cover" />
          ) : null}
          {item.type === 'text' ? (
            <Text style={[styles.msg, mine && styles.msgMine]}>{String(item.text)}</Text>
          ) : null}
          {item.type === 'audio' ? (
            <View style={styles.audioRow}>
              <Ionicons name="mic" size={18} color="#54656F" />
              <Text style={styles.msg}>رسالة صوتية</Text>
            </View>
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
  };

  if (!uid) return null;

  if (loading) {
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
          style={styles.chatList}
          data={visibleMessages}
          keyExtractor={(m) => String(m.id)}
          renderItem={renderItem}
          contentContainerStyle={[
            listContentStyle,
            { paddingHorizontal: layout.paddingHorizontal },
          ]}
          showsVerticalScrollIndicator={false}
          removeClippedSubviews={false}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        />

        <View
          style={styles.chatOverlayTop}
          pointerEvents="box-none"
          needsOffscreenAlphaCompositing={Platform.OS === 'ios'}
          onLayout={(e) => setTopOverlayHeight(e.nativeEvent.layout.height)}
        >
          <BookingChatHeader
            title={String(chat?.clientName || 'عميلة')}
            avatarUrl={
              typeof chat?.clientAvatarUrl === 'string' ? chat.clientAvatarUrl : null
            }
            avatarSeed={typeof chat?.userId === 'string' ? chat.userId : undefined}
            avatarColorIndex={
              typeof chat?.clientAvatarColorIndex === 'number'
                ? chat.clientAvatarColorIndex
                : null
            }
            headerStyle={layout.headerStyle}
          />

          {isOtherPartyTyping(chat, VIEWER_ROLE) ? (
            <ChatGlassBar style={layout.bannerStyle} edge="top">
              <Text style={styles.typing}>يكتب الآن...</Text>
            </ChatGlassBar>
          ) : null}

          {isRecording ? (
            <ChatGlassBar style={layout.bannerStyle} edge="top">
              <Text style={styles.recordingText}>جاري التسجيل... ارفعي إصبعك للإرسال</Text>
            </ChatGlassBar>
          ) : null}
        </View>

        <KeyboardAvoidingView
          style={styles.chatOverlayBottom}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={0}
          pointerEvents="box-none"
          needsOffscreenAlphaCompositing={Platform.OS === 'ios'}
          onLayout={(e) => setBottomOverlayHeight(e.nativeEvent.layout.height)}
        >
          <BookingChatComposer
            text={text}
            onChangeText={(v) => {
              setText(v);
              if (resolvedChatId && !expired) {
                setTypingState(resolvedChatId, VIEWER_ROLE).catch(() => {});
              }
            }}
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
