import { Ionicons } from '@expo/vector-icons';
import React, { useCallback } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  View,
} from 'react-native';
import { SupportPageShell } from '../../components/support/SupportPageShell';
import { SUPPORT_FAB_CLEARANCE } from '../../components/support/SupportFloatingButton';
import { useAuth } from '../../context/AuthContext';
import { useSupportInbox } from '../../hooks/useSupportInbox';
import { useTabScreenBottomPadding } from '../../hooks/useTabScreenBottomPadding';
import { formatChatInboxTime, timestampMs } from '../../lib/chat/saudiTime';
import { openSupportCompose, openSupportConversation, SUPPORT_INBOX_PATH } from '../../lib/openSupport';
import {
  getSupportStatusLabel,
  isActiveSupportStatus,
  isClosedSupportStatus,
  type SupportConversation,
} from '../../lib/supportConversationUi';
import { DesignSystem } from '../../utils/designSystem';
import { SUPPORT_ROW_LTR } from './supportLayout';
import { supportInboxStyles as styles } from './supportInboxStyles';

const PURPLE = DesignSystem.colors.primary;

export default function SupportInboxScreen() {
  const { firebaseUser, user } = useAuth();
  const uid = firebaseUser?.uid || user?.id || '';
  const { conversations, loading, error, refresh } = useSupportInbox();
  const tabBottomPadding = useTabScreenBottomPadding(16);

  const openConversation = useCallback((conversationId: string) => {
    if (!conversationId) return;
    openSupportConversation(conversationId);
  }, []);

  const renderItem = ({ item }: { item: SupportConversation }) => {
    const unread = isActiveSupportStatus(item.status) ? Number(item.unreadForUser) || 0 : 0;
    const preview = item.lastMessage || item.subject || 'محادثة دعم';
    const isClosed = isClosedSupportStatus(item.status);

    return (
      <Pressable
        onPress={() => openConversation(item.id)}
        style={({ pressed }) => [
          styles.inboxRow,
          isClosed && styles.inboxRowClosed,
          pressed && styles.inboxRowPressed,
        ]}
      >
        <View style={[styles.inboxRowInner, SUPPORT_ROW_LTR]}>
          <View style={styles.rowStart}>
            {unread > 0 ? (
              <View style={styles.inboxBadge}>
                <Text style={styles.inboxBadgeText}>{unread > 99 ? '99+' : unread}</Text>
              </View>
            ) : null}
            <Ionicons name="chevron-back" size={20} color="#c7c7cc" />
          </View>

          <View style={styles.inboxTextCol}>
            <View style={[styles.inboxRowTop, SUPPORT_ROW_LTR]}>
              <Text
                style={[styles.inboxSubject, isClosed && styles.inboxSubjectClosed]}
                numberOfLines={1}
              >
                {item.subject || 'محادثة دعم'}
              </Text>
              <Text style={styles.inboxTime}>
                {formatChatInboxTime(timestampMs(item.lastMessageAt))}
              </Text>
            </View>
            <View style={styles.inboxMetaRow}>
              {isClosed ? (
                <Text style={[styles.inboxStatusBadge, styles.inboxStatusBadgeClosed]}>
                  {getSupportStatusLabel(item.status)}
                </Text>
              ) : (
                <Text style={[styles.inboxStatusBadge, styles.inboxStatusBadgeActive]}>
                  {getSupportStatusLabel(item.status)}
                </Text>
              )}
              <Text
                style={[
                  styles.inboxPreview,
                  unread > 0 && styles.inboxPreviewUnread,
                  isClosed && styles.inboxPreviewClosed,
                ]}
                numberOfLines={1}
              >
                {preview}
              </Text>
            </View>
          </View>

          <View style={[styles.inboxIconBox, isClosed && styles.inboxIconBoxClosed]}>
            <Ionicons name="headset-outline" size={22} color={isClosed ? '#AEAEB2' : PURPLE} />
          </View>
        </View>
      </Pressable>
    );
  };

  const renderEmpty = () => {
    if (loading) {
      return (
        <View style={styles.centerBox}>
          <ActivityIndicator color={PURPLE} />
        </View>
      );
    }

    if (error) {
      return (
        <View style={styles.centerBox}>
          <Ionicons name="cloud-offline-outline" size={64} color="#D1D1D6" />
          <Text style={styles.emptyTitle}>تعذر تحميل المحادثات</Text>
          <Text style={styles.emptySubtitle}>{error}</Text>
          <Pressable onPress={refresh} style={[styles.primaryButton, styles.inboxPrimaryButton]}>
            <Text style={styles.primaryButtonText}>إعادة المحاولة</Text>
          </Pressable>
        </View>
      );
    }

    return (
      <View style={styles.centerBox}>
        <Ionicons name="chatbubbles-outline" size={72} color="#D1D1D6" />
        <Text style={styles.emptyTitle}>لا توجد محادثات دعم بعد</Text>
        <Text style={styles.emptySubtitle}>
          ابدئي محادثة جديدة مع فريق زينة وسنرد عليكِ في أقرب وقت
        </Text>
      </View>
    );
  };

  if (!uid) {
    return (
      <SupportPageShell title="دعم زينة" backHref="/more/support" showFab={false}>
        <View style={styles.centerBox}>
          <Text style={styles.loginText}>سجّلي الدخول للتواصل مع فريق الدعم</Text>
        </View>
      </SupportPageShell>
    );
  }

  return (
    <SupportPageShell
      title="دعم زينة"
      backHref="/more/support"
      onFabPress={openSupportCompose}
      fabLabel="محادثة جديدة"
    >
      <View style={styles.sectionCard}>
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={[
            styles.inboxListContent,
            { paddingBottom: tabBottomPadding + SUPPORT_FAB_CLEARANCE },
          ]}
          ListEmptyComponent={renderEmpty}
          scrollEnabled={conversations.length > 0}
        />
      </View>
    </SupportPageShell>
  );
}
