import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Switch,
  Linking,
  Alert,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import {
  useFonts,
  NotoNaskhArabic_400Regular,
  NotoNaskhArabic_500Medium,
  NotoNaskhArabic_600SemiBold,
  NotoNaskhArabic_700Bold,
} from '@expo-google-fonts/noto-naskh-arabic';
import { Ionicons } from '@expo/vector-icons';
import { AppHeader, MoreSubpageHeader } from '../../../components/ui';
import { NotificationService } from '../../../lib/services/NotificationService';
import { useAuth } from '../../../context/AuthContext';
import { DesignSystem } from '../../../utils/designSystem';
import { useTabScreenBottomPadding } from '../../../hooks/useTabScreenBottomPadding';

const MENU_ICON_GRAY = '#8E8E93';
const MENU_DIVIDER = '#C6C6C8';

export default function AppSettingsPage() {
  const tabBottomPadding = useTabScreenBottomPadding();
  const { user } = useAuth();
  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_500Medium,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [loadingNotifications, setLoadingNotifications] = useState(true);
  const [pushTokenPreview, setPushTokenPreview] = useState<string | null>(null);

  const refreshNotificationStatus = useCallback(async () => {
    setLoadingNotifications(true);
    try {
      const { status } = await Notifications.getPermissionsAsync();
      setNotificationsEnabled(status === 'granted');
      if (status === 'granted') {
        await NotificationService.getInstance().initialize();
        setPushTokenPreview(NotificationService.getInstance().getPushToken());
      } else {
        setPushTokenPreview(null);
      }
    } catch {
      setNotificationsEnabled(false);
    } finally {
      setLoadingNotifications(false);
    }
  }, []);

  useEffect(() => {
    refreshNotificationStatus();
  }, [refreshNotificationStatus]);

  useEffect(() => {
    if (!user?.id || !notificationsEnabled) return;
    const salonId = user.stylistId || user.id;
    NotificationService.getInstance()
      .persistPushTokenForUser(user.id, salonId)
      .catch((err) => console.warn('Push token sync on settings open failed:', err));
  }, [user?.id, user?.stylistId, notificationsEnabled]);

  const syncPushToken = async () => {
    if (!user?.id) return;
    const salonId = user.stylistId || user.id;
    const ok = await NotificationService.getInstance().persistPushTokenForUser(user.id, salonId);
    Alert.alert(
      ok ? 'تمت المزامنة' : 'تعذرت المزامنة',
      ok
        ? 'تم حفظ توكن الإشعارات لحساب الصالون. جرّبي حجزاً جديداً الآن.'
        : 'لم نتمكن من الحصول على توكن الإشعارات. تأكدي من الإذن ومن استخدام build حقيقي وليس Expo Go.'
    );
  };

  const testBookingNotification = async () => {
    await NotificationService.getInstance().sendImmediateNotification(
      'حجز جديد (اختبار)',
      'هذا اختبار لإشعار الحجز — إذا ظهر، الجهاز يستقبل الإشعارات بشكل صحيح.',
      { type: 'new_booking' }
    );
  };

  const handleToggleNotifications = async (next: boolean) => {
    if (next) {
      const { status } = await Notifications.requestPermissionsAsync();
      const granted = status === 'granted';
      setNotificationsEnabled(granted);
      if (granted) {
        await NotificationService.getInstance().initialize();
        if (user?.id) {
          const salonId = user.stylistId || user.id;
          await NotificationService.getInstance().persistPushTokenForUser(user.id, salonId);
        }
      } else {
        Alert.alert(
          'الإشعارات معطّلة',
          'فعّلي الإشعارات من إعدادات الجهاز للحصول على تنبيهات المواعيد والمحادثات.'
        );
      }
      return;
    }

    Alert.alert(
      'إيقاف الإشعارات',
      'لإيقاف الإشعارات بالكامل، استخدمي إعدادات الجهاز.',
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'فتح الإعدادات',
          onPress: () => Linking.openSettings().catch(() => {}),
        },
      ]
    );
    await refreshNotificationStatus();
  };

  const openSystemSettings = () => {
    Linking.openSettings().catch(() => {
      Alert.alert('تعذر الفتح', 'لم نتمكن من فتح إعدادات الجهاز.');
    });
  };

  if (!fontsLoaded) {
    return null;
  }

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <AppHeader />
      <MoreSubpageHeader title="الإعدادات" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: tabBottomPadding }]} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <View style={[styles.row, styles.rowDivider]}>
            <Switch
              value={notificationsEnabled}
              onValueChange={handleToggleNotifications}
              disabled={loadingNotifications}
              trackColor={{ false: '#E5E5EA', true: 'rgba(152, 132, 180, 0.45)' }}
              thumbColor={notificationsEnabled ? DesignSystem.colors.primary : '#f4f3f4'}
            />
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>إشعارات التطبيق</Text>
              <Text style={styles.rowSub}>
                تنبيهات الحجوزات الجديدة والمواعيد والمحادثات
              </Text>
            </View>
            <View style={styles.iconBox}>
              <Ionicons name="notifications-outline" size={22} color={MENU_ICON_GRAY} />
            </View>
          </View>

          <TouchableOpacity style={styles.row} onPress={openSystemSettings} activeOpacity={0.65}>
            <Ionicons name="chevron-back" size={20} color="#c7c7cc" />
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>إعدادات الجهاز</Text>
              <Text style={styles.rowSub}>إدارة الأذونات والإشعارات من نظام {Platform.OS === 'ios' ? 'iOS' : 'Android'}</Text>
            </View>
            <View style={styles.iconBox}>
              <Ionicons name="settings-outline" size={22} color={MENU_ICON_GRAY} />
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <View style={[styles.row, styles.rowDivider]}>
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>تشخيص إشعارات الحجز</Text>
              <Text style={styles.rowSub}>
                حساب: {user?.id?.slice(0, 10) || '—'}…{'\n'}
                صالون: {(user?.stylistId || user?.id || '—').slice(0, 14)}…{'\n'}
                توكن: {pushTokenPreview ? `${pushTokenPreview.slice(0, 22)}…` : 'غير مسجّل'}
              </Text>
            </View>
            <View style={styles.iconBox}>
              <Ionicons name="medical-outline" size={22} color={MENU_ICON_GRAY} />
            </View>
          </View>

          <TouchableOpacity style={[styles.row, styles.rowDivider]} onPress={syncPushToken} activeOpacity={0.65}>
            <Ionicons name="chevron-back" size={20} color="#c7c7cc" />
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>مزامنة توكن الإشعارات</Text>
              <Text style={styles.rowSub}>احفظي التوكن على السيرفر قبل اختبار حجز جديد</Text>
            </View>
            <View style={styles.iconBox}>
              <Ionicons name="cloud-upload-outline" size={22} color={MENU_ICON_GRAY} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.row} onPress={testBookingNotification} activeOpacity={0.65}>
            <Ionicons name="chevron-back" size={20} color="#c7c7cc" />
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>اختبار إشعار حجز (محلي)</Text>
              <Text style={styles.rowSub}>يختبر ظهور الإشعار على الجهاز نفسه</Text>
            </View>
            <View style={styles.iconBox}>
              <Ionicons name="flash-outline" size={22} color={MENU_ICON_GRAY} />
            </View>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f2f2f7',
  },
  content: {
    padding: 16,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 12,
    direction: 'ltr',
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: MENU_DIVIDER,
  },
  rowTextCol: {
    flex: 1,
    alignItems: 'flex-end',
  },
  rowTitle: {
    fontSize: 16,
    fontFamily: 'NotoNaskhArabic_500Medium',
    color: DesignSystem.colors.textPrimary,
    textAlign: 'right',
    writingDirection: 'rtl',
    width: '100%',
  },
  rowSub: {
    marginTop: 4,
    fontSize: 13,
    fontFamily: 'NotoNaskhArabic_400Regular',
    color: DesignSystem.colors.textSecondary,
    textAlign: 'right',
    writingDirection: 'rtl',
    lineHeight: 20,
    width: '100%',
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: MENU_DIVIDER,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
