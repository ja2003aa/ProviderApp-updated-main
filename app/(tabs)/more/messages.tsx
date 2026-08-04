import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader, BackButton, MORE_MENU_HREF } from '../../../components/ui';
import { ClientPersonAvatar } from '../../../components/clients/ClientNameWithAvatar';
import { goBackOrReplace } from '../../../lib/navigation/goBackOrReplace';
import { normalizeAvatarColorIndex } from '../../../lib/avatar/personAvatar';
import { withArabicDigitNormalization } from '../../../lib/arabicDigits';
import {
  chatMatchesQuickSearch,
  enrichSalonChatsWithClientPhones,
  findChatIdsMatchingMessageHistory,
  normalizeChatSearchQuery,
} from '../../../lib/chat/chatInboxSearch';
import { formatChatInboxTime, timestampMs } from '../../../lib/chat/saudiTime';
import { useAuth } from '../../../context/AuthContext';
import { usePermissions } from '../../../hooks/usePermissions';
import { useTabScreenBottomPadding } from '../../../hooks/useTabScreenBottomPadding';
import {
  hideBookingChatForAdmin,
  enrichSalonChatsForAdmin,
  getAdminChatPreview,
  getAdminUnreadCount,
  subscribeSalonBookingChats,
} from '../../../lib/chat/bookingChatService';
import { isBookingChatExpired } from '../../../lib/chat/bookingChatExpiry';
import { DesignSystem } from '../../../utils/designSystem';

const DS = DesignSystem.colors;
const TYPO = DesignSystem.typography;
const CARD_ROW_RTL = { direction: 'rtl' as const };

const HEADER_ROW_LTR = { direction: 'ltr' as const };

const INBOX_BG = '#f2f2f7';
const INBOX_ROW_BG = '#FFFFFF';
const INBOX_DIVIDER = '#C6C6C8';
const COUNT_BADGE_NUMERIC_FONT = Platform.select({
  ios: 'System',
  android: 'sans-serif-medium',
  default: 'System',
}) as string;

function countBadgeFontSize(size: number) {
  return size <= 20 ? 10 : 11;
}

function CountBadge({
  value,
  max = 9,
  size = 22,
  bordered = false,
  style,
}: {
  value: number;
  max?: number;
  size?: number;
  bordered?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const label = value > max ? `${max}+` : String(value);
  const wide = label.length > 1;
  const fontSize = countBadgeFontSize(size);

  return (
    <View
      style={[
        styles.countBadge,
        {
          height: size,
          minWidth: size,
          borderRadius: size / 2,
          paddingHorizontal: wide ? 5 : 0,
        },
        bordered && styles.countBadgeBordered,
        style,
      ]}
    >
      <Text
        allowFontScaling={false}
        style={[styles.countBadgeText, { fontSize, lineHeight: fontSize }]}
      >
        {label}
      </Text>
    </View>
  );
}

const CARD_TEXT = {
  textAlign: 'right' as const,
  writingDirection: 'rtl' as const,
};

function getPreviewMeta(item: Record<string, unknown>): string {
  const preview = getAdminChatPreview(item);
  if (preview.type === 'image') return 'صورة';
  if (preview.type === 'audio') return 'رسالة صوتية';
  const text = preview.text.trim();
  if (text) return text;
  return 'ابدئي المحادثة مع العميلة';
}

function confirmDeleteChat(onConfirm: () => void) {
  Alert.alert(
    'حذف المحادثة',
    'سيتم حذف المحادثة من قائمتك فقط. العميلة ستبقى محادثاتها كما هي، ويمكنكِ بدء محادثة جديدة لاحقاً معها.',
    [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'حذف', style: 'destructive', onPress: onConfirm },
    ]
  );
}

function StatIcon({
  icon,
  count,
  highlight = false,
  showBadgeWhenZero = true,
  compact = false,
  accessibilityLabel,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  count: number;
  highlight?: boolean;
  showBadgeWhenZero?: boolean;
  compact?: boolean;
  accessibilityLabel: string;
}) {
  const showBadge = showBadgeWhenZero || count > 0;
  const circleSize = compact ? 34 : 40;
  const iconSize = compact ? 18 : 21;

  return (
    <View
      style={[styles.statIconWrap, compact && styles.statIconWrapCompact]}
      accessibilityRole="text"
      accessibilityLabel={`${accessibilityLabel}: ${count}`}
    >
      <View
        style={[
          styles.statIconCircle,
          { width: circleSize, height: circleSize, borderRadius: circleSize / 2 },
          highlight && styles.statIconCircleHighlight,
        ]}
      >
        <Ionicons
          name={icon}
          size={iconSize}
          color={highlight ? DS.primary : DS.textSecondary}
        />
      </View>
      {showBadge ? (
        <CountBadge
          value={count}
          max={99}
          size={20}
          bordered
          style={styles.statBadgeAnchor}
        />
      ) : null}
    </View>
  );
}

export default function MessagesScreen() {
  const router = useRouter();
  const tabBottomPadding = useTabScreenBottomPadding(8);
  const { user } = useAuth();
  const { isAdmin } = usePermissions();
  const footerBottomInset = tabBottomPadding;
  const [chats, setChats] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [deepMatchIds, setDeepMatchIds] = useState<Set<string> | null>(null);

  const normalizedSearch = useMemo(() => normalizeChatSearchQuery(searchQuery), [searchQuery]);

  const quickFilteredChats = useMemo(() => {
    if (!normalizedSearch) return chats;
    return chats.filter((chat) => chatMatchesQuickSearch(chat, normalizedSearch));
  }, [chats, normalizedSearch]);

  const displayedChats = useMemo(() => {
    if (!normalizedSearch) return chats;
    if (deepMatchIds) {
      return chats.filter((chat) => deepMatchIds.has(String(chat.id)));
    }
    return quickFilteredChats;
  }, [chats, normalizedSearch, deepMatchIds, quickFilteredChats]);

  useEffect(() => {
    if (!normalizedSearch) {
      setDeepMatchIds(null);
      setSearchLoading(false);
      return undefined;
    }

    const quickIds = new Set(quickFilteredChats.map((chat) => String(chat.id)));
    const remainingIds = chats
      .map((chat) => String(chat.id))
      .filter((id) => !quickIds.has(id));

    if (remainingIds.length === 0) {
      setDeepMatchIds(quickIds);
      setSearchLoading(false);
      return undefined;
    }

    setDeepMatchIds(null);
    setSearchLoading(true);
    const timer = setTimeout(() => {
      findChatIdsMatchingMessageHistory(remainingIds, normalizedSearch)
        .then((historyMatches) => {
          const merged = new Set(quickIds);
          historyMatches.forEach((id) => merged.add(id));
          setDeepMatchIds(merged);
        })
        .finally(() => setSearchLoading(false));
    }, 300);

    return () => clearTimeout(timer);
  }, [chats, normalizedSearch, quickFilteredChats]);

  const unreadChatsCount = useMemo(
    () => chats.filter((chat) => getAdminUnreadCount(chat) > 0).length,
    [chats]
  );

  useEffect(() => {
    if (!isAdmin || !user?.stylistId) {
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    const unsub = subscribeSalonBookingChats(
      user.stylistId,
      (rows) => {
        enrichSalonChatsForAdmin(rows)
          .then((enriched) => enrichSalonChatsWithClientPhones(user.stylistId!, enriched))
          .then((enriched) => {
            if (!cancelled) {
              setChats(enriched);
              setLoading(false);
            }
          })
          .catch(() => {
            if (!cancelled) {
              setChats(rows);
              setLoading(false);
            }
          });
      },
      () => {
        if (!cancelled) setLoading(false);
      }
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [isAdmin, user?.stylistId]);

  const handleDeleteChat = async (chatId: string) => {
    try {
      await hideBookingChatForAdmin(chatId);
    } catch (error) {
      console.error('delete chat error:', error);
      Alert.alert('تعذر الحذف', 'حدث خطأ أثناء حذف المحادثة. حاولي مرة أخرى.');
    }
  };

  if (!isAdmin) {
    return (
      <SafeAreaView style={styles.safe} edges={['left', 'right']}>
        <AppHeader />
        <MessagesInboxHeader
          searchQuery=""
          onSearchQueryChange={() => {}}
          searchLoading={false}
          onBack={() => goBackOrReplace(router, MORE_MENU_HREF)}
          editable={false}
        />
        <EmptyState
          icon="lock-closed-outline"
          title="غير متاح"
          subtitle="المحادثات متاحة لمديرة الصالون فقط."
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['left', 'right']}>
      <AppHeader />
      <MessagesInboxHeader
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        searchLoading={searchLoading}
        onBack={() => goBackOrReplace(router, MORE_MENU_HREF)}
        leftAction={
          !loading ? (
            <StatIcon
              icon="mail-unread-outline"
              count={unreadChatsCount}
              highlight={unreadChatsCount > 0}
              showBadgeWhenZero={false}
              accessibilityLabel="محادثات غير مقروءة"
              compact
            />
          ) : undefined
        }
      />

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={DS.primary} />
          <Text style={styles.loadingText}>جاري تحميل المحادثات...</Text>
        </View>
      ) : (
        <View style={styles.listArea}>
          <FlatList
            style={styles.list}
            data={displayedChats}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: footerBottomInset },
              displayedChats.length === 0 && styles.listContentEmpty,
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              searchLoading && normalizedSearch ? (
                <View style={styles.searchLoadingWrap}>
                  <ActivityIndicator size="small" color={DS.primary} />
                  <Text style={styles.searchLoadingText}>جاري البحث...</Text>
                </View>
              ) : normalizedSearch ? (
                <EmptyState
                  icon="search-outline"
                  title="لا توجد نتائج"
                  subtitle="جرّبي البحث باسم العميلة أو رقمها أو كلمة من المحادثة."
                />
              ) : (
                <EmptyState
                  icon="chatbubbles-outline"
                  title="لا توجد محادثات بعد"
                  subtitle="عندما تتواصل العميلات مع الصالون ستظهر محادثاتهن هنا."
                />
              )
            }
            renderItem={({ item }) => (
              <SwipeableChatRow
                item={item}
                onPress={(chatId) => router.push(`/chat/${chatId}`)}
                onDelete={handleDeleteChat}
              />
            )}
          />
        </View>
      )}
    </SafeAreaView>
  );
}

function MessagesInboxHeader({
  searchQuery,
  onSearchQueryChange,
  searchLoading,
  onBack,
  leftAction,
  editable = true,
}: {
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  searchLoading: boolean;
  onBack: () => void;
  leftAction?: React.ReactNode;
  editable?: boolean;
}) {
  return (
    <View style={styles.inboxHeader}>
      <View style={[styles.inboxHeaderRow, HEADER_ROW_LTR]}>
        <View style={styles.inboxHeaderSide}>{leftAction ?? <View style={styles.inboxHeaderSidePlaceholder} />}</View>

        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color={DS.textTertiary} />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={withArabicDigitNormalization(onSearchQueryChange)}
            placeholder=""
            textAlign="right"
            writingDirection="rtl"
            returnKeyType="search"
            editable={editable}
            autoCorrect={false}
            autoCapitalize="none"
            spellCheck={false}
            keyboardType="default"
            clearButtonMode="while-editing"
            accessibilityLabel="بحث في المحادثات"
          />
          {searchLoading ? (
            <ActivityIndicator size="small" color={DS.primary} style={styles.searchSpinner} />
          ) : searchQuery.length > 0 && editable ? (
            <TouchableOpacity
              onPress={() => onSearchQueryChange('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel="مسح البحث"
            >
              <Ionicons name="close-circle" size={18} color={DS.textTertiary} />
            </TouchableOpacity>
          ) : null}
        </View>

        <BackButton onPress={onBack} accessibilityLabel="العودة إلى المزيد" iconColor={DS.textPrimary} />
      </View>
    </View>
  );
}

function EmptyState({
  icon,
  title,
  subtitle,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
}) {
  return (
    <View style={styles.emptyWrap}>
      <View style={styles.emptyIconCircle}>
        <Ionicons name={icon} size={36} color={DS.primary} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptySubtitle}>{subtitle}</Text>
    </View>
  );
}

function SwipeableChatRow({
  item,
  onPress,
  onDelete,
}: {
  item: Record<string, unknown>;
  onPress: (chatId: string) => void;
  onDelete: (chatId: string) => void;
}) {
  const swipeableRef = useRef<Swipeable>(null);
  const [rowHeight, setRowHeight] = useState(0);
  const expired = isBookingChatExpired(item.expiresAt as { toMillis?: () => number });
  const unread = getAdminUnreadCount(item);
  const chatId = String(item.id);
  const clientName = String(item.clientName || 'عميلة');
  const clientAvatarUrl =
    (typeof item.clientAvatarUrl === 'string' && item.clientAvatarUrl) || null;
  const clientAvatarColorIndex = normalizeAvatarColorIndex(item.clientAvatarColorIndex);
  const clientUserId = typeof item.userId === 'string' ? item.userId : null;
  const preview = getPreviewMeta(item);
  const clearedAt = timestampMs(item.adminClearedAt);
  const lastAt = timestampMs(item.lastMessageAt);
  const timeLabel =
    clearedAt > 0 && lastAt <= clearedAt ? '' : formatChatInboxTime(item.lastMessageAt);
  const hasUnread = unread > 0;

  const renderLeftActions = () => (
    <View style={[styles.deleteActionWrap, rowHeight > 0 && { height: rowHeight }]}>
      <TouchableOpacity
        style={[styles.deleteAction, rowHeight > 0 && { height: rowHeight }]}
        onPress={() => {
          swipeableRef.current?.close();
          confirmDeleteChat(() => onDelete(chatId));
        }}
        accessibilityLabel="حذف المحادثة"
        activeOpacity={0.85}
      >
        <Ionicons name="trash-outline" size={22} color="#fff" />
        <Text style={styles.deleteActionText}>حذف</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <Swipeable
      ref={swipeableRef}
      renderLeftActions={renderLeftActions}
      leftThreshold={40}
      overshootLeft={false}
      containerStyle={styles.swipeContainer}
    >
      <View style={styles.rowWrap} onLayout={(e) => setRowHeight(e.nativeEvent.layout.height)}>
        <TouchableOpacity
          style={styles.row}
          activeOpacity={0.6}
          onPress={() => onPress(chatId)}
        >
          <View style={[styles.rowInner, CARD_ROW_RTL]}>
            <ClientPersonAvatar
              name={clientName}
              userId={clientUserId}
              imageUri={clientAvatarUrl}
              colorIndex={clientAvatarColorIndex}
              size={44}
            />

            <View style={styles.contentCol}>
              <View style={styles.nameRow}>
                {timeLabel ? (
                  <Text style={styles.timeText} numberOfLines={1}>
                    {timeLabel}
                  </Text>
                ) : null}
                <Text
                  style={[styles.clientName, hasUnread && styles.clientNameUnread]}
                  numberOfLines={1}
                >
                  {clientName}
                </Text>
              </View>
              <View style={styles.previewRow}>
                {hasUnread ? (
                  <CountBadge value={unread} />
                ) : expired ? (
                  <View style={styles.expiredPill}>
                    <Text style={styles.expiredPillText}>منتهية</Text>
                  </View>
                ) : null}
                <Text
                  style={[styles.previewText, hasUnread && styles.previewTextUnread]}
                  numberOfLines={1}
                >
                  {preview}
                </Text>
              </View>
            </View>
          </View>
        </TouchableOpacity>
      </View>
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: INBOX_BG,
  },
  inboxHeader: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
  },
  inboxHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
  },
  inboxHeaderSide: {
    minWidth: 34,
    alignItems: 'flex-start',
    justifyContent: 'center',
    flexShrink: 0,
    overflow: 'visible',
  },
  inboxHeaderSidePlaceholder: {
    width: 34,
    height: 34,
  },
  searchBar: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 40,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: DS.borderLight,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: TYPO.fontFamily.medium,
    fontSize: TYPO.fontSize.base,
    color: DS.textPrimary,
    backgroundColor: '#FFFFFF',
    paddingVertical: Platform.OS === 'ios' ? 8 : 6,
  },
  searchSpinner: {
    marginLeft: 2,
  },
  headerStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    overflow: 'visible',
    paddingTop: 2,
  },
  statIconWrap: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  statIconWrapCompact: {
    width: 40,
    height: 40,
  },
  statIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f7f6fa',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: DS.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statIconCircleHighlight: {
    backgroundColor: DS.primaryLighter,
    borderColor: 'rgba(152, 132, 180, 0.35)',
  },
  statBadgeAnchor: {
    position: 'absolute',
    top: 0,
    right: -2,
  },
  countBadge: {
    backgroundColor: DS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeBordered: {
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  countBadgeText: {
    fontFamily: COUNT_BADGE_NUMERIC_FONT,
    fontWeight: '600',
    color: '#FFFFFF',
    textAlign: 'center',
    includeFontPadding: false,
    ...(Platform.OS === 'android' ? { textAlignVertical: 'center' as const } : {}),
  },
  listArea: {
    flex: 1,
    backgroundColor: INBOX_BG,
  },
  list: {
    flex: 1,
    backgroundColor: INBOX_BG,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingBottom: 48,
  },
  loadingText: {
    fontFamily: TYPO.fontFamily.medium,
    fontSize: TYPO.fontSize.base,
    color: DS.textSecondary,
    writingDirection: 'rtl',
  },
  listContent: {
    paddingBottom: 8,
  },
  listContentEmpty: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  searchLoadingWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    gap: 10,
  },
  searchLoadingText: {
    fontFamily: TYPO.fontFamily.medium,
    fontSize: TYPO.fontSize.base,
    color: DS.textSecondary,
    writingDirection: 'rtl',
  },
  swipeContainer: {
    backgroundColor: INBOX_ROW_BG,
  },
  rowWrap: {
    backgroundColor: INBOX_ROW_BG,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: INBOX_DIVIDER,
  },
  row: {
    backgroundColor: INBOX_ROW_BG,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  rowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    minHeight: 52,
  },
  deleteActionWrap: {
    justifyContent: 'center',
    backgroundColor: INBOX_ROW_BG,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    width: '100%',
    direction: 'ltr',
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    marginTop: 2,
    direction: 'ltr',
  },
  timeText: {
    fontFamily: TYPO.fontFamily.regular,
    fontSize: 11,
    color: '#8696A0',
    textAlign: 'left',
    writingDirection: 'rtl',
    lineHeight: 17,
    flexShrink: 0,
  },
  expiredPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: '#f3f3f3',
  },
  expiredPillText: {
    fontFamily: TYPO.fontFamily.medium,
    fontSize: 10,
    color: DS.textTertiary,
    writingDirection: 'rtl',
  },
  contentCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    alignItems: 'stretch',
    direction: 'ltr',
  },
  clientName: {
    flex: 1,
    minWidth: 0,
    fontFamily: TYPO.fontFamily.semiBold,
    fontSize: 17,
    color: '#333333',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  clientNameUnread: {
    fontFamily: TYPO.fontFamily.bold,
    color: '#333333',
  },
  previewText: {
    flex: 1,
    minWidth: 0,
    fontFamily: TYPO.fontFamily.regular,
    fontSize: 14,
    color: '#667781',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  previewTextUnread: {
    fontFamily: TYPO.fontFamily.medium,
    color: '#3B4A54',
  },
  deleteAction: {
    width: 72,
    backgroundColor: DS.error,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  deleteActionText: {
    fontFamily: TYPO.fontFamily.semiBold,
    fontSize: TYPO.fontSize.sm,
    color: DS.white,
    writingDirection: 'rtl',
  },
  emptyWrap: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 24,
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: DS.primaryLighter,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontFamily: TYPO.fontFamily.bold,
    fontSize: TYPO.fontSize.lg,
    color: DS.textPrimary,
    textAlign: 'center',
    writingDirection: 'rtl',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontFamily: TYPO.fontFamily.regular,
    fontSize: TYPO.fontSize.base,
    color: DS.textSecondary,
    textAlign: 'center',
    writingDirection: 'rtl',
    lineHeight: 22,
  },
});
