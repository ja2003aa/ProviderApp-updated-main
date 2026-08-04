import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader, MoreSubpageHeader } from '../../components/ui';
import { useSupportInbox } from '../../hooks/useSupportInbox';
import { useTabScreenBottomPadding } from '../../hooks/useTabScreenBottomPadding';
import { formatChatInboxTime, timestampMs } from '../../lib/chat/saudiTime';
import { openSupportCompose, openSupportConversation } from '../../lib/openSupport';
import { Rtl } from '../../lib/setupRTL';
import {
  getSupportCategoryLabel,
  getSupportStatusLabel,
  isActiveSupportStatus,
  type SupportConversation,
} from '../../lib/supportConversationUi';
import { supportInboxStyles as styles } from './supportInboxStyles';

function ConversationRow({ item }: { item: SupportConversation }) {
  const active = isActiveSupportStatus(item.status);
  const hasUnread = (item.unreadForUser || 0) > 0;

  return (
    <TouchableOpacity
      style={styles.rowCard}
      activeOpacity={0.75}
      onPress={() => openSupportConversation(item.id)}
    >
      <View style={styles.rowTop}>
        {hasUnread ? <View style={styles.unreadDot} /> : null}
        <Text style={[styles.rowSubject, Rtl.text]} numberOfLines={1}>
          {item.subject || 'محادثة دعم'}
        </Text>
        <View style={[styles.statusBadge, !active && styles.statusBadgeClosed]}>
          <Text
            style={[
              styles.statusBadgeText,
              !active && styles.statusBadgeTextClosed,
              Rtl.text,
            ]}
          >
            {getSupportStatusLabel(item.status)}
          </Text>
        </View>
      </View>
      <Text style={[styles.rowPreview, Rtl.text]} numberOfLines={2}>
        {item.lastMessage || 'لا توجد رسائل بعد'}
      </Text>
      <View style={styles.rowMeta}>
        <Text style={[styles.rowTime, Rtl.text]}>
          {formatChatInboxTime(timestampMs(item.lastMessageAt))}
        </Text>
        <Text style={[styles.rowTime, Rtl.text]}>
          {getSupportCategoryLabel(item.category)}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

export default function SupportInboxScreen() {
  const tabBottomPadding = useTabScreenBottomPadding();
  const { conversations, loading, error, needsIndex, refresh } = useSupportInbox();

  return (
    <SafeAreaView style={styles.screen} edges={['left', 'right']}>
      <AppHeader />
      <MoreSubpageHeader title="محادثات الدعم" />

      {loading ? (
        <View style={styles.emptyWrap}>
          <ActivityIndicator size="large" color="#9884b4" />
        </View>
      ) : error ? (
        <View style={styles.errorBox}>
          <Text style={[styles.errorText, Rtl.text]}>{error}</Text>
          {needsIndex ? (
            <TouchableOpacity style={styles.retryBtn} onPress={refresh} activeOpacity={0.8}>
              <Text style={[styles.retryBtnText, Rtl.text]}>إعادة المحاولة</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: tabBottomPadding + 72 },
            conversations.length === 0 && { flexGrow: 1 },
          ]}
          renderItem={({ item }) => <ConversationRow item={item} />}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Ionicons name="chatbubbles-outline" size={42} color="#b0b0b8" />
              <Text style={[styles.emptyTitle, Rtl.text]}>لا توجد محادثات بعد</Text>
              <Text style={[styles.emptyText, Rtl.text]}>
                ابدئي محادثة جديدة مع فريق زينة وسنرد عليكِ في أقرب وقت.
              </Text>
            </View>
          }
        />
      )}

      <View style={{ paddingBottom: tabBottomPadding - 24 }}>
        <TouchableOpacity style={styles.footerBtn} onPress={openSupportCompose} activeOpacity={0.85}>
          <Text style={[styles.footerBtnText, Rtl.text]}>محادثة جديدة</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
