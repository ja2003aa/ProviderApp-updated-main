import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';
import BookingChatComposer from '../../components/chat/BookingChatComposer';
import BookingChatHeader from '../../components/chat/BookingChatHeader';
import { useAuth } from '../../context/AuthContext';
import { useBookingChatRecorder } from '../../hooks/useBookingChatRecorder';
import { usePermissions } from '../../hooks/usePermissions';
import {
  clearTypingState,
  getMessageReceiptStatus,
  isOtherPartyTyping,
  markMessagesRead,
  sendAudioMessage,
  sendImageMessage,
  sendTextMessage,
  setTypingState,
  subscribeBookingChat,
  subscribeBookingMessages,
} from '../../lib/chat/bookingChatService';
import { isBookingChatExpired } from '../../lib/chat/bookingChatExpiry';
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
  return new Intl.DateTimeFormat('ar-SA', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export default function ProviderBookingChatScreen() {
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const resolvedId = Array.isArray(bookingId) ? bookingId[0] : bookingId;
  const router = useRouter();
  const { user, firebaseUser } = useAuth();
  const { isAdmin } = usePermissions();
  const layout = useChatScreenLayout();
  const [chat, setChat] = useState<Record<string, unknown> | null>(null);
  const [messages, setMessages] = useState<Record<string, unknown>[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const listRef = useRef<FlatList>(null);

  const expired = isBookingChatExpired(chat?.expiresAt as { toMillis?: () => number });

  useEffect(() => {
    if (!isAdmin) {
      Alert.alert('غير مسموح', 'المحادثات لمديرة الصالون فقط.');
      router.back();
    }
  }, [isAdmin, router]);

  useEffect(() => {
    if (!resolvedId) return undefined;
    const unsubChat = subscribeBookingChat(resolvedId, setChat);
    const unsubMsgs = subscribeBookingMessages(resolvedId, setMessages);
    setLoading(false);
    return () => {
      unsubChat();
      unsubMsgs();
      clearTypingState(resolvedId).catch(() => {});
    };
  }, [resolvedId]);

  useEffect(() => {
    if (resolvedId && messages.length) {
      markMessagesRead(resolvedId, messages, VIEWER_ROLE).catch(() => {});
    }
  }, [resolvedId, messages]);

  const uid = firebaseUser?.uid || user?.id;

  const { isRecording, micPressableProps, micAvailable } = useBookingChatRecorder({
    disabled: expired || sending || !chat || !uid,
    onSendAudio: async ({ localUri, durationMs }) => {
      if (!chat || !resolvedId || !uid) return;
      await sendAudioMessage({
        bookingId: resolvedId,
        chat,
        senderId: uid,
        senderRole: VIEWER_ROLE,
        localUri,
        durationMs,
      });
    },
  });

  const handleSend = async () => {
    if (!text.trim() || !chat || !resolvedId || !uid) return;
    setSending(true);
    try {
      await sendTextMessage({
        bookingId: resolvedId,
        chat,
        senderId: uid,
        senderRole: VIEWER_ROLE,
        text,
      });
      setText('');
      await clearTypingState(resolvedId);
    } catch (e: unknown) {
      Alert.alert('تعذر الإرسال', e instanceof Error ? e.message : '');
    } finally {
      setSending(false);
    }
  };

  const handlePickImage = useCallback(async () => {
    if (!chat || !resolvedId || expired || !uid) return;
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85,
    });
    if (r.canceled || !r.assets[0]) return;
    setSending(true);
    try {
      await sendImageMessage({
        bookingId: resolvedId,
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
  }, [chat, expired, resolvedId, uid]);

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
              <Ionicons name="mic" size={18} color={mine ? '#fff' : PURPLE} />
              <Text style={[styles.msg, mine && styles.msgMine]}>رسالة صوتية</Text>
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
                color="rgba(255,255,255,0.85)"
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
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator style={{ flex: 1 }} color={PURPLE} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <BookingChatHeader
        title={String(chat?.clientName || 'عميلة')}
        headerStyle={layout.headerStyle}
      />

      {isOtherPartyTyping(chat, VIEWER_ROLE) ? (
        <Text style={[styles.typing, layout.bannerStyle]}>يكتب الآن...</Text>
      ) : null}

      {isRecording ? (
        <View style={[styles.recordingBanner, layout.bannerStyle]}>
          <Text style={styles.recordingText}>جاري التسجيل... ارفعي إصبعك للإرسال</Text>
        </View>
      ) : null}

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        <View style={[styles.listWrap, { paddingHorizontal: layout.paddingHorizontal }]}>
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => String(m.id)}
            renderItem={renderItem}
            contentContainerStyle={layout.listContentStyle}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          />
        </View>

        <BookingChatComposer
          text={text}
          onChangeText={(v) => {
            setText(v);
            if (resolvedId && !expired) setTypingState(resolvedId, VIEWER_ROLE).catch(() => {});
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
    </SafeAreaView>
  );
}
