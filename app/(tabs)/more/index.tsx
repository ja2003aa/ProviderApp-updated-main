import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, useFocusEffect } from 'expo-router';
import {
  useFonts,
  NotoNaskhArabic_400Regular,
  NotoNaskhArabic_500Medium,
  NotoNaskhArabic_600SemiBold,
  NotoNaskhArabic_700Bold,
} from '@expo-google-fonts/noto-naskh-arabic';
import { Ionicons, MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { usePermissions } from '../../../hooks/usePermissions';
import { useTabScreenBottomPadding } from '../../../hooks/useTabScreenBottomPadding';
import { useAuth } from '../../../context/AuthContext';
import { AppHeader, PersonAvatar } from '../../../components/ui';
import { useChatNotifications } from '../../../context/ChatNotificationContext';
import { useSupportInbox } from '../../../hooks/useSupportInbox';
import { stylistFirebaseService } from '../../../lib/stylist/firebase-service';
import { fetchStylistReviewsSummary } from '../../../lib/reviews/stylistReviewsSummary';
import { resolveProviderLogoUrl } from '../../../lib/provider/profileMedia';
import { DesignSystem } from '../../../utils/designSystem';

type MenuOption = {
  label: string;
  iconName: string;
  iconSet?: 'ionicons' | 'material' | 'fontawesome5';
  href: string;
  permission: null | 'manage_experts';
  badgeCount?: number;
  adminOnly?: boolean;
};

type MenuSection = {
  title: string;
  items: MenuOption[];
};

const MENU_BG = '#f2f2f7';
const MENU_DIVIDER = '#C6C6C8';
const ACCENT = DesignSystem.colors.primary;
const CHEVRON = '#c7c7cc';
const MENU_ICON_GRAY = '#8E8E93';
const STAR_COLOR = '#f5b800';

/** صف بمواقع ثابتة: سهم يسار | نص | أيقونة يمين */
const MENU_ROW_LTR = { direction: 'ltr' as const };

function MenuIcon({
  name,
  iconSet = 'ionicons',
}: {
  name: string;
  iconSet?: MenuOption['iconSet'];
}) {
  if (iconSet === 'material') {
    return <MaterialIcons name={name as any} size={22} color={MENU_ICON_GRAY} />;
  }
  if (iconSet === 'fontawesome5') {
    return <FontAwesome5 name={name} size={17} color={MENU_ICON_GRAY} />;
  }
  return <Ionicons name={name as any} size={22} color={MENU_ICON_GRAY} />;
}

function MenuRow({ item }: { item: MenuOption }) {
  const showBadge = (item.badgeCount ?? 0) > 0;

  return (
    <Link href={item.href as any} asChild>
      <TouchableOpacity activeOpacity={0.65} style={styles.row}>
        <View style={[styles.rowInner, MENU_ROW_LTR]}>
          <View style={styles.rowStart}>
            {showBadge ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {(item.badgeCount ?? 0) > 99 ? '99+' : item.badgeCount}
                </Text>
              </View>
            ) : null}
            <Ionicons name="chevron-back" size={20} color={CHEVRON} />
          </View>

          <Text style={styles.rowLabel} numberOfLines={1}>
            {item.label}
          </Text>

          <View style={styles.iconBox}>
            <MenuIcon name={item.iconName} iconSet={item.iconSet} />
          </View>
        </View>
      </TouchableOpacity>
    </Link>
  );
}

function SignOutRow({ onPress }: { onPress: () => void }) {
  return (
    <TouchableOpacity activeOpacity={0.65} style={styles.row} onPress={onPress}>
      <View style={[styles.rowInner, MENU_ROW_LTR]}>
        <View style={styles.rowStart}>
          <Ionicons name="chevron-back" size={20} color={CHEVRON} />
        </View>
        <Text style={[styles.rowLabel, styles.signOutLabel]} numberOfLines={1}>
          تسجيل الخروج
        </Text>
        <View style={styles.iconBox}>
          <Ionicons name="log-out-outline" size={22} color={MENU_ICON_GRAY} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

function AccountOwnerCard({
  name,
  imageUri,
  userId,
  averageRating,
}: {
  name: string;
  imageUri?: string | null;
  userId?: string | null;
  averageRating: number;
}) {
  return (
    <Link href="/more/profile" asChild>
      <TouchableOpacity activeOpacity={0.7} style={styles.ownerCard}>
        <View style={[styles.ownerInner, MENU_ROW_LTR]}>
          <View style={styles.ownerRating}>
            <Text style={styles.ownerRatingText}>
              <Text style={styles.ownerRatingStar}>★ </Text>
              {averageRating.toFixed(1)}
            </Text>
          </View>
          <View style={styles.ownerTextCol}>
            <Text style={styles.ownerName} numberOfLines={1}>
              {name || 'حسابي'}
            </Text>
            <Text style={styles.ownerTagline}>حسابك جاهز — استمتعي بتجربة زينة</Text>
          </View>
          <PersonAvatar
            name={name || 'حسابي'}
            imageUri={imageUri}
            seed={userId || name}
            size={52}
          />
        </View>
      </TouchableOpacity>
    </Link>
  );
}

export default function MoreMenu() {
  const tabBottomPadding = useTabScreenBottomPadding();
  const { user, signOut } = useAuth();
  const { isAdmin, hasPermission } = usePermissions();
  const { unreadChatsCount } = useChatNotifications();
  const { unreadCount: supportUnreadCount } = useSupportInbox();
  const [ownerName, setOwnerName] = useState(user?.name || '');
  const [ownerImage, setOwnerImage] = useState<string | null>(null);
  const [averageRating, setAverageRating] = useState(0);

  const stylistId = user?.stylistId || user?.id || '';

  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_500Medium,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  useEffect(() => {
    let cancelled = false;
    if (!stylistId) {
      setOwnerName(user?.name || '');
      setOwnerImage(null);
      return undefined;
    }

    stylistFirebaseService
      .getStylist(stylistId)
      .then((profile) => {
        if (cancelled) return;
        if (profile) {
          setOwnerName(profile.name || user?.name || '');
          setOwnerImage(resolveProviderLogoUrl(profile));
        } else {
          setOwnerName(user?.name || '');
          setOwnerImage(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setOwnerName(user?.name || '');
          setOwnerImage(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user?.name, stylistId]);

  const loadAverageRating = useCallback(async () => {
    if (!stylistId) {
      setAverageRating(0);
      return;
    }
    try {
      const summary = await fetchStylistReviewsSummary(stylistId);
      setAverageRating(summary.averageRating);
    } catch {
      setAverageRating(0);
    }
  }, [stylistId]);

  useFocusEffect(
    useCallback(() => {
      loadAverageRating();
    }, [loadAverageRating])
  );

  const sections: MenuSection[] = [
    {
      title: 'main',
      items: [
        {
          label: 'إعداد الحساب',
          iconName: 'person-circle-outline',
          href: '/more/account',
          permission: null,
        },
        {
          label: 'المحادثات',
          iconName: 'chatbubbles-outline',
          href: '/more/messages',
          permission: null,
          badgeCount: unreadChatsCount,
        },
        {
          label: 'التقييمات',
          iconName: 'star-outline',
          href: '/more/reviews',
          permission: null,
        },
        {
          label: 'أكواد الخصم',
          iconName: 'pricetag-outline',
          href: '/more/vouchers',
          permission: null,
        },
        {
          label: 'دعوة صديقة',
          iconName: 'gift-outline',
          href: '/more/referral',
          permission: null,
        },
      ],
    },
    {
      title: 'settings-support',
      items: [
        {
          label: 'الإعدادات',
          iconName: 'settings-outline',
          href: '/more/app-settings',
          permission: null,
        },
        {
          label: 'الدعم الفني',
          iconName: 'help-circle-outline',
          href: '/more/support',
          permission: null,
          badgeCount: supportUnreadCount,
        },
        {
          label: 'حول التطبيق',
          iconName: 'information-circle-outline',
          href: '/more/about',
          permission: null,
        },
      ],
    },
  ];

  const handleSignOut = () => {
    Alert.alert('تسجيل الخروج', 'هل أنتِ متأكدة من تسجيل الخروج من حسابك؟', [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'تسجيل الخروج',
        style: 'destructive',
        onPress: () => {
          signOut().catch(() => {
            Alert.alert('تعذر تسجيل الخروج', 'حدث خطأ. حاولي مرة أخرى.');
          });
        },
      },
    ]);
  };

  const visibleSections = sections
    .map((section) => ({
      ...section,
      items: section.items.filter((option) => {
        if (option.adminOnly && !isAdmin) return false;
        if (!option.permission) return true;
        return hasPermission(option.permission);
      }),
    }))
    .filter((section) => section.items.length > 0);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <AppHeader />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: tabBottomPadding }]}
        showsVerticalScrollIndicator={false}
      >
        <AccountOwnerCard
          name={ownerName}
          imageUri={ownerImage}
          userId={user?.id}
          averageRating={averageRating}
        />

        {visibleSections.map((section) => (
          <View key={section.title} style={styles.section}>
            <View style={styles.sectionCard}>
              {section.items.map((item) => (
                <MenuRow key={`${section.title}-${item.href}`} item={item} />
              ))}
            </View>
          </View>
        ))}

        <View style={styles.section}>
          <View style={styles.sectionCard}>
            <SignOutRow onPress={handleSignOut} />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: MENU_BG,
  },
  scroll: {
    flex: 1,
    backgroundColor: MENU_BG,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  ownerCard: {
    backgroundColor: DesignSystem.colors.white,
    borderRadius: 16,
    marginBottom: 20,
    overflow: 'hidden',
  },
  ownerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 12,
    minHeight: 80,
  },
  ownerTextCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'flex-end',
    gap: 4,
  },
  ownerRating: {
    flexShrink: 0,
    alignSelf: 'center',
  },
  ownerRatingText: {
    fontSize: 16,
    lineHeight: 22,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    color: DesignSystem.colors.textPrimary,
    includeFontPadding: false,
  },
  ownerRatingStar: {
    color: STAR_COLOR,
    fontSize: 15,
    lineHeight: 22,
    includeFontPadding: false,
  },
  ownerName: {
    width: '100%',
    fontSize: 18,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    color: DesignSystem.colors.textPrimary,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  ownerTagline: {
    width: '100%',
    fontSize: 13,
    fontFamily: 'NotoNaskhArabic_400Regular',
    color: DesignSystem.colors.textSecondary,
    textAlign: 'right',
    writingDirection: 'rtl',
    lineHeight: 20,
  },
  section: {
    marginBottom: 16,
  },
  sectionCard: {
    backgroundColor: DesignSystem.colors.white,
    borderRadius: 16,
    overflow: 'hidden',
  },
  row: {
    backgroundColor: DesignSystem.colors.white,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: MENU_DIVIDER,
  },
  rowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    minHeight: 54,
    gap: 12,
  },
  rowStart: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 6,
    minWidth: 36,
    flexShrink: 0,
  },
  rowLabel: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'NotoNaskhArabic_500Medium',
    color: DesignSystem.colors.textPrimary,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  signOutLabel: {
    color: DesignSystem.colors.error,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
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
  badge: {
    backgroundColor: ACCENT,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  badgeText: {
    color: DesignSystem.colors.white,
    fontSize: 10,
    fontFamily: 'NotoNaskhArabic_700Bold',
  },
});
