import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader } from '../../../components/ui';
import { useAuth } from '../../../context/AuthContext';
import { usePermissions } from '../../../hooks/usePermissions';
import { subscribeSalonBookingChats } from '../../../lib/chat/bookingChatService';
import { isBookingChatExpired } from '../../../lib/chat/bookingChatExpiry';
import { DesignSystem } from '../../../utils/designSystem';

export default function MessagesScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { isAdmin } = usePermissions();
  const [chats, setChats] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAdmin || !user?.stylistId) {
      setLoading(false);
      return undefined;
    }
    const unsub = subscribeSalonBookingChats(
      user.stylistId,
      (rows) => {
        setChats(rows);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return unsub;
  }, [isAdmin, user?.stylistId]);

  if (!isAdmin) {
    return (
      <SafeAreaView style={styles.safe}>
        <AppHeader />
        <Text style={styles.empty}>المحادثات متاحة لمديرة الصالون فقط.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['left', 'right']}>
      <AppHeader />
      <Text style={styles.title}>رسائل العميلات</Text>
      {loading ? (
        <ActivityIndicator style={{ marginTop: 24 }} color={DesignSystem.colors.primary} />
      ) : (
        <FlatList
          data={chats}
          keyExtractor={(item) => String(item.id)}
          ListEmptyComponent={
            <Text style={styles.empty}>لا توجد محادثات بعد.</Text>
          }
          renderItem={({ item }) => {
            const expired = isBookingChatExpired(
              item.expiresAt as { toMillis?: () => number }
            );
            const unread = (item.unreadForAdmin as number) || 0;
            return (
              <TouchableOpacity
                style={styles.row}
                onPress={() => router.push(`/chat/${item.id}`)}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{String(item.clientName || 'عميلة')}</Text>
                  <Text style={styles.preview} numberOfLines={1}>
                    {String(item.lastMessageText || '—')}
                  </Text>
                  {item.bookingDate ? (
                    <Text style={styles.meta}>
                      {String(item.bookingDate)}
                      {item.bookingStartTime ? ` · ${item.bookingStartTime}` : ''}
                    </Text>
                  ) : null}
                </View>
                {unread > 0 ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
                  </View>
                ) : null}
                {expired ? (
                  <Text style={styles.expired}>منتهية</Text>
                ) : (
                  <Ionicons name="chevron-back" size={20} color="#ccc" />
                )}
              </TouchableOpacity>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: DesignSystem.colors.background },
  title: {
    fontSize: 22,
    fontWeight: '700',
    paddingHorizontal: 20,
    paddingVertical: 12,
    textAlign: 'right',
  },
  row: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    gap: 10,
  },
  name: { fontSize: 16, fontWeight: '600', textAlign: 'right' },
  preview: { fontSize: 14, color: '#666', marginTop: 4, textAlign: 'right' },
  meta: { fontSize: 12, color: '#999', marginTop: 4, textAlign: 'right' },
  badge: {
    backgroundColor: DesignSystem.colors.primary,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  expired: { fontSize: 11, color: '#999' },
  empty: { textAlign: 'center', color: '#888', marginTop: 40, paddingHorizontal: 24 },
});
