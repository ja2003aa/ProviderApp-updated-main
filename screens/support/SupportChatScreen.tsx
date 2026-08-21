import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  View,
} from 'react-native';
import BookingChatComposer from '../../components/chat/BookingChatComposer';
import BookingChatHeader from '../../components/chat/BookingChatHeader';
import { ChatGlassBar } from '../../components/chat/ChatGlassBar';
import { useAuth } from '../../context/AuthContext';
import { useTabScreenBottomPadding } from '../../hooks/useTabScreenBottomPadding';
import {
  bubbleAlignStyle,
  bookingChatScreenStyles as chatStyles,
  CHAT_WALLPAPER,
} from '../../lib/chat/bookingChatScreenStyles';
import { formatChatInboxTime, timestampMs } from '../../lib/chat/saudiTime';
import { useChatScreenLayout } from '../../lib/chat/useChatScreenLayout';
import {
  NEW_SUPPORT_TICKET_PATH,
  openNewSupportTicket,
  RESERVED_SUPPORT_CONVERSATION_IDS,
  SUPPORT_INBOX_PATH,
} from '../../lib/openSupport';
import {
  canReopenSupportConversation,
  getSupportStatusLabel,
  isActiveSupportStatus,
  isClosedSupportStatus,
  type SupportConversation,
} from '../../lib/supportConversationUi';
import {
  markSupportConversationReadForUser,
  reopenSupportConversation,
  sendSupportMessage,
  subscribeSupportConversation,
  subscribeSupportMessages,
  type SupportMessage,
} from '../../services/supportChatService';
import { SupportFloatingButton } from '../../components/support/SupportFloatingButton';
import { DesignSystem } from '../../utils/designSystem';
import { supportInboxStyles as inboxStyles } from './supportInboxStyles';

const PURPLE = DesignSystem.colors.primary;

function readConversationId(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return '';
  try {
    return decodeURIComponent(String(raw)).trim();
  } catch {
    return String(raw).trim();
  }
}

export default function SupportChatScreen() {
  const router = useRouter();
  const { conversationId: conversationIdParam } = useLocalSearchParams<{ conversationId: string }>();
  const conversationId = readConversationId(conversationIdParam);
  const { firebaseUser, user } = useAuth();
  const uid = firebaseUser?.uid || user?.id || '';
  const senderName = user?.name || 'مزودة';
  const layout = useChatScreenLayout();
  const tabBottomPadding = useTabScreenBottomPadding(0);

  const [conversation, setConversation] = useState<SupportConversation | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [ready, setReady] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [topOverlayHeight, setTopOverlayHeight] = useState(0);
  const [bottomOverlayHeight, setBottomOverlayHeight] = useState(0);
  const listRef = useRef<FlatList<SupportMessage>>(null);

  const isClosed = isClosedSupportStatus(conversation?.status);
  const canReopen = useMemo(
    () => (conversation ? canReopenSupportConversation(conversation) : false),
    [conversation]
  );
  const canSend = isActiveSupportStatus(conversation?.status);

  const listContentStyle = useMemo(
    () => ({
      paddingTop: topOverlayHeight + 8,
      paddingBottom: bottomOverlayHeight + 8,
      flexGrow: 1,
      backgroundColor: CHAT_WALLPAPER,
    }),
    [bottomOverlayHeight, topOverlayHeight]
  );

  useEffect(() => {
    if (!conversationId || !RESERVED_SUPPORT_CONVERSATION_IDS.has(conversationId)) return;
    router.replace(NEW_SUPPORT_TICKET_PATH as never);
  }, [conversationId, router]);

  useEffect(() => {
    if (!conversationId) {
      setReady(true);
      return undefined;
    }

    const unsubConversation = subscribeSupportConversation(
      conversationId,
      (row) => {
        setConversation(row);
        setReady(true);
      },
      () => setReady(true)
    );

    const unsubMessages = subscribeSupportMessages(conversationId, (list) => {
      setMessages(list);
      requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
    });

    return () => {
      unsubConversation();
      unsubMessages();
    };
  }, [conversationId]);

  useEffect(() => {
    if (!conversationId || !uid) return;
    markSupportConversationReadForUser(conversationId).catch(() => undefined);
  }, [conversationId, uid, messages.length]);

  const handleBack = () => {
    router.replace(SUPPORT_INBOX_PATH as never);
  };

  const handleSend = useCallback(async () => {
    const trimmed = text.trim();
    if (!trimmed || sending || !conversationId || !uid || !canSend || !conversation) return;

    setSending(true);
    try {
      await sendSupportMessage({
        conversationId,
        senderId: uid,
        senderName,
        text: trimmed,
        conversation,
      });
      setText('');
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'حاولي مرة أخرى';
      Alert.alert('تعذر الإرسال', message);
    } finally {
      setSending(false);
    }
  }, [canSend, conversation, conversationId, senderName, sending, text, uid]);

  const handleReopen = useCallback(async () => {
    if (!conversationId || reopening) return;

    setReopening(true);
    try {
      await reopenSupportConversation(conversationId);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'حاولي مرة أخرى';
      Alert.alert('تعذر إعادة الفتح', message);
    } finally {
      setReopening(false);
    }
  }, [conversationId, reopening]);

  const renderMessage = ({ item }: { item: SupportMessage }) => {
    const mine = item.senderRole === 'provider';
    return (
      <View style={[chatStyles.bubbleRow, bubbleAlignStyle(mine)]}>
        <View style={[chatStyles.bubble, mine ? chatStyles.bubbleMine : chatStyles.bubbleTheirs]}>
          <Text style={[chatStyles.msg, mine && chatStyles.msgMine]}>{item.text}</Text>
          <View style={[chatStyles.metaRow, !mine && chatStyles.metaRowTheirs]}>
            <Text style={[chatStyles.metaTime, !mine && chatStyles.metaTimeTheirs]}>
              {formatChatInboxTime(timestampMs(item.createdAt))}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  const renderClosedFooter = () => (
    <ChatGlassBar
      style={{
        paddingHorizontal: layout.paddingHorizontal,
        paddingTop: 8,
        paddingBottom: Math.max(layout.paddingBottom, tabBottomPadding),
      }}
      edge="bottom"
    >
      <View style={inboxStyles.closedFooter}>
        <Text style={inboxStyles.closedFooterTitle}>
          {conversation?.status === 'closed' ? 'المحادثة مغلقة' : 'تم حل هذا الطلب'}
        </Text>
        <Text style={inboxStyles.closedFooterText}>
          {canReopen
            ? 'يمكنك مراجعة الرسائل أعلاه. لإرسال رسالة جديدة، أعيدي فتح المحادثة أو استخدمي زر الدعم أسفل الشاشة.'
            : 'يمكنك مراجعة الرسائل أعلاه. لطلب مساعدة جديدة، استخدمي زر الدعم أسفل الشاشة.'}
        </Text>
        <View style={inboxStyles.closedFooterActions}>
          {canReopen ? (
            <Pressable
              onPress={() => void handleReopen()}
              disabled={reopening}
              style={[inboxStyles.closedFooterButton, inboxStyles.closedFooterButtonPrimary]}
            >
              <Text style={inboxStyles.closedFooterButtonTextPrimary}>
                {reopening ? 'جاري إعادة الفتح...' : 'إعادة فتح المحادثة'}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </ChatGlassBar>
  );

  if (!ready) {
    return (
      <View style={chatStyles.safe}>
        <ActivityIndicator style={{ flex: 1 }} color={PURPLE} />
      </View>
    );
  }

  if (!conversation) {
    return (
      <View style={chatStyles.safe}>
        <BookingChatHeader title="دعم زينة" onBack={handleBack} headerStyle={layout.headerStyle} />
        <View style={{ flex: 1, alignItems: 'stretch', justifyContent: 'center', padding: 24 }}>
          <Text style={inboxStyles.emptySubtitle}>لم يتم العثور على المحادثة</Text>
        </View>
      </View>
    );
  }

  const headerSubtitle = [
    conversation.subject || 'محادثة دعم',
    isClosed ? getSupportStatusLabel(conversation.status) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={chatStyles.safe}>
      <StatusBar style="dark" translucent backgroundColor="transparent" />

      <View style={chatStyles.chatRoot}>
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          style={chatStyles.chatList}
          contentContainerStyle={[
            listContentStyle,
            { paddingHorizontal: layout.paddingHorizontal },
          ]}
          renderItem={renderMessage}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        />

        <View
          style={chatStyles.chatOverlayTop}
          pointerEvents="box-none"
          onLayout={(e) => setTopOverlayHeight(e.nativeEvent.layout.height)}
        >
          <BookingChatHeader
            title="دعم زينة"
            subtitle={headerSubtitle}
            avatarSeed="support"
            onBack={handleBack}
            headerStyle={layout.headerStyle}
          />
        </View>

        <View
          style={chatStyles.chatOverlayBottom}
          pointerEvents="box-none"
          onLayout={(e) => setBottomOverlayHeight(e.nativeEvent.layout.height)}
        >
          {isClosed ? (
            renderClosedFooter()
          ) : (
            <BookingChatComposer
              text={text}
              onChangeText={setText}
              onSend={() => void handleSend()}
              onPickImage={() => {}}
              micPressableProps={{}}
              showMic={false}
              isRecording={false}
              sending={sending}
              expired={false}
              composerStyle={{
                ...layout.composerStyle,
                paddingBottom: Math.max(layout.paddingBottom, tabBottomPadding),
              }}
            />
          )}
        </View>

        <SupportFloatingButton
          onPress={() => openNewSupportTicket()}
          accessibilityLabel="محادثة جديدة"
          bottomOffset={bottomOverlayHeight + 8}
        />
      </View>
    </View>
  );
}
