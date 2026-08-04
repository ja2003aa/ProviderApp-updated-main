import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader, MoreSubpageHeader } from '../../components/ui';
import { ChatGlassBar } from '../../components/chat/ChatGlassBar';
import { useAuth } from '../../context/AuthContext';
import { useTabScreenBottomPadding } from '../../hooks/useTabScreenBottomPadding';
import {
  bubbleAlignStyle,
  bookingChatScreenStyles as chatStyles,
  CHAT_WALLPAPER,
} from '../../lib/chat/bookingChatScreenStyles';
import { formatChatInboxTime, timestampMs } from '../../lib/chat/saudiTime';
import { openSupportCompose } from '../../lib/openSupport';
import { Rtl } from '../../lib/setupRTL';
import {
  canReopenSupportConversation,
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
import { supportInboxStyles as styles } from './supportInboxStyles';

function MessageBubble({ message, mine }: { message: SupportMessage; mine: boolean }) {
  return (
    <View style={[chatStyles.bubbleRow, bubbleAlignStyle(mine)]}>
      <View style={[chatStyles.bubble, mine ? chatStyles.bubbleMine : chatStyles.bubbleTheirs]}>
        <Text style={[chatStyles.msg, mine && chatStyles.msgMine, Rtl.text]}>{message.text}</Text>
        <View style={[chatStyles.metaRow, !mine && chatStyles.metaRowTheirs]}>
          <Text style={[chatStyles.metaTime, !mine && chatStyles.metaTimeTheirs]}>
            {formatChatInboxTime(timestampMs(message.createdAt))}
          </Text>
        </View>
      </View>
    </View>
  );
}

export default function SupportChatScreen() {
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>();
  const tabBottomPadding = useTabScreenBottomPadding(12);
  const { firebaseUser, user } = useAuth();
  const uid = firebaseUser?.uid || user?.id || '';
  const senderName = user?.name || 'مزودة';

  const [conversation, setConversation] = useState<SupportConversation | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [reopening, setReopening] = useState(false);
  const listRef = useRef<FlatList<SupportMessage>>(null);

  const id = String(conversationId || '');
  const canSend = conversation ? isActiveSupportStatus(conversation.status) : false;
  const isClosed = conversation ? isClosedSupportStatus(conversation.status) : false;
  const canReopen = conversation ? canReopenSupportConversation(conversation) : false;

  useEffect(() => {
    if (!id) return undefined;

    const unsubConversation = subscribeSupportConversation(
      id,
      (data) => {
        setConversation(data);
        setLoading(false);
      },
      () => setLoading(false)
    );

    const unsubMessages = subscribeSupportMessages(id, (list) => {
      setMessages(list);
      requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
    });

    return () => {
      unsubConversation();
      unsubMessages();
    };
  }, [id]);

  useEffect(() => {
    if (!id || !conversation) return;
    if ((conversation.unreadForUser || 0) > 0) {
      markSupportConversationReadForUser(id).catch(() => undefined);
    }
  }, [id, conversation?.unreadForUser]);

  const handleSend = async () => {
    const value = text.trim();
    if (!value || !conversation || !uid || !canSend) return;

    setSending(true);
    try {
      await sendSupportMessage({
        conversationId: id,
        senderId: uid,
        senderName,
        text: value,
        conversation,
      });
      setText('');
    } catch (error: any) {
      Alert.alert('تعذّر الإرسال', error?.message || 'حاولي مرة أخرى.');
    } finally {
      setSending(false);
    }
  };

  const handleReopen = async () => {
    if (!id || !canReopen) return;
    setReopening(true);
    try {
      await reopenSupportConversation(id);
    } catch (error: any) {
      Alert.alert('تعذّر إعادة الفتح', error?.message || 'حاولي مرة أخرى.');
    } finally {
      setReopening(false);
    }
  };

  return (
    <SafeAreaView style={chatStyles.safe} edges={['left', 'right']}>
      <AppHeader backgroundColor={CHAT_WALLPAPER} />
      <MoreSubpageHeader title={conversation?.subject || 'محادثة الدعم'} />

      <KeyboardAvoidingView
        style={chatStyles.chatRoot}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        <View style={chatStyles.listWrap}>
          {loading ? (
            <View style={styles.emptyWrap}>
              <ActivityIndicator size="large" color="#9884b4" />
            </View>
          ) : (
            <FlatList
              ref={listRef}
              data={messages}
              keyExtractor={(item) => item.id}
              style={chatStyles.chatList}
              contentContainerStyle={{
                paddingHorizontal: 16,
                paddingTop: 12,
                paddingBottom: isClosed ? 16 : 88,
                backgroundColor: CHAT_WALLPAPER,
                flexGrow: 1,
              }}
              renderItem={({ item }) => (
                <MessageBubble message={item} mine={item.senderRole === 'provider'} />
              )}
              ListEmptyComponent={
                <View style={styles.emptyWrap}>
                  <Text style={[styles.emptyText, Rtl.text]}>ابدئي المحادثة بإرسال رسالتكِ الأولى.</Text>
                </View>
              }
              onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
            />
          )}
        </View>

        {isClosed ? (
          <ChatGlassBar
            style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: tabBottomPadding }}
            edge="bottom"
          >
            <View style={styles.closedFooter}>
              <Text style={[styles.closedText, Rtl.text]}>تم حل هذا الطلب</Text>
              {canReopen ? (
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={handleReopen}
                  disabled={reopening}
                >
                  {reopening ? (
                    <ActivityIndicator color="#9884b4" />
                  ) : (
                    <Text style={[styles.secondaryBtnText, Rtl.text]}>إعادة فتح المحادثة</Text>
                  )}
                </Pressable>
              ) : null}
              <Pressable style={styles.submitBtn} onPress={openSupportCompose}>
                <Text style={[styles.submitBtnText, Rtl.text]}>محادثة جديدة</Text>
              </Pressable>
            </View>
          </ChatGlassBar>
        ) : (
          <ChatGlassBar
            style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: tabBottomPadding }}
            edge="bottom"
          >
            <View style={chatStyles.composerRow}>
              <TextInput
                style={[chatStyles.input, Rtl.textInput]}
                value={text}
                onChangeText={setText}
                placeholder="اكتبي رسالتكِ..."
                placeholderTextColor="#999"
                multiline
                editable={canSend && !sending}
              />
              <Pressable
                style={({ pressed }) => [
                  chatStyles.iconBtn,
                  chatStyles.sendBtn,
                  pressed && chatStyles.sendBtnPressed,
                  (!text.trim() || sending || !canSend) && chatStyles.sendBtnDisabled,
                ]}
                onPress={handleSend}
                disabled={sending || !text.trim() || !canSend}
              >
                {sending ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Ionicons
                    name="send"
                    size={18}
                    color="#fff"
                    style={{ transform: [{ scaleX: -1 }] }}
                  />
                )}
              </Pressable>
            </View>
          </ChatGlassBar>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
