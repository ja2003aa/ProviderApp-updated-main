import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link } from 'expo-router';
import {
  useFonts,
  NotoNaskhArabic_400Regular,
  NotoNaskhArabic_500Medium,
  NotoNaskhArabic_600SemiBold,
  NotoNaskhArabic_700Bold,
} from '@expo-google-fonts/noto-naskh-arabic';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { AppHeader, MoreSubpageHeader } from '../../../components/ui';
import { usePermissions } from '../../../hooks/usePermissions';
import { useTabScreenBottomPadding } from '../../../hooks/useTabScreenBottomPadding';
import { DesignSystem } from '../../../utils/designSystem';

const MENU_ICON_GRAY = '#8E8E93';
const MENU_DIVIDER = '#C6C6C8';
const CHEVRON = '#c7c7cc';
const ROW_LTR = { direction: 'ltr' as const };

type AccountItem = {
  label: string;
  iconName: string;
  iconSet?: 'ionicons' | 'material';
  href: string;
  permission: null | 'manage_experts';
};

function AccountMenuIcon({
  name,
  iconSet = 'ionicons',
}: {
  name: string;
  iconSet?: AccountItem['iconSet'];
}) {
  if (iconSet === 'material') {
    return <MaterialIcons name={name as any} size={22} color={MENU_ICON_GRAY} />;
  }
  return <Ionicons name={name as any} size={22} color={MENU_ICON_GRAY} />;
}

function AccountMenuRow({ item }: { item: AccountItem }) {
  return (
    <Link href={item.href as any} asChild>
      <TouchableOpacity activeOpacity={0.65} style={styles.row}>
        <View style={[styles.rowInner, ROW_LTR]}>
          <Ionicons name="chevron-back" size={20} color={CHEVRON} />
          <Text style={styles.rowLabel} numberOfLines={1}>
            {item.label}
          </Text>
          <View style={styles.iconBox}>
            <AccountMenuIcon name={item.iconName} iconSet={item.iconSet} />
          </View>
        </View>
      </TouchableOpacity>
    </Link>
  );
}

export default function AccountHubPage() {
  const tabBottomPadding = useTabScreenBottomPadding();
  const { hasPermission } = usePermissions();

  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_500Medium,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  const items = useMemo(() => {
    const all: AccountItem[] = [
      {
        label: 'معلومات الحساب',
        iconName: 'person-outline',
        href: '/more/profile',
        permission: null,
      },
      {
        label: 'الموقع والخدمة',
        iconName: 'location-outline',
        href: '/more/profile-location',
        permission: null,
      },
      {
        label: 'إعدادات الحجز',
        iconName: 'calendar-outline',
        href: '/more/profile-booking',
        permission: null,
      },
      {
        label: 'الأسعار والدفع',
        iconName: 'card-outline',
        href: '/more/profile-pricing',
        permission: null,
      },
      {
        label: 'الخدمات',
        iconName: 'sparkles-outline',
        href: '/more/services',
        permission: null,
      },
      {
        label: 'إدارة الخبيرات',
        iconName: 'people-outline',
        iconSet: 'material',
        href: '/more/staff',
        permission: 'manage_experts',
      },
    ];

    return all.filter((option) => {
      if (!option.permission) return true;
      return hasPermission(option.permission);
    });
  }, [hasPermission]);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <AppHeader />
      <MoreSubpageHeader title="إعداد الحساب" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: tabBottomPadding }]} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          {items.map((item) => (
            <AccountMenuRow key={item.href} item={item} />
          ))}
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
  rowLabel: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'NotoNaskhArabic_500Medium',
    color: DesignSystem.colors.textPrimary,
    textAlign: 'right',
    writingDirection: 'rtl',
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
