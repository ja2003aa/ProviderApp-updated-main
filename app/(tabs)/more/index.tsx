import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link } from 'expo-router';
import { Ionicons, MaterialIcons, FontAwesome5, Entypo } from '@expo/vector-icons';
import { usePermissions } from '../../../hooks/usePermissions';
import { AppHeader } from '../../../components/ui';

export default function MoreMenu() {
  const { isAdmin, hasPermission } = usePermissions();

  const allOptions = [
    {
      label: 'إدارة الحساب',
      icon: <Ionicons name="person-outline" size={20} color="#9884b4" />,
      href: '/more/profile',
      permission: null,
    },
    {
      label: 'الإعدادات',
      icon: <Ionicons name="settings-outline" size={20} color="#9884b4" />,
      href: '/more/settings',
      permission: null,
    },
    {
      label: 'الخدمات',
      icon: <Ionicons name="construct-outline" size={20} color="#9884b4" />,
      href: '/more/services',
      permission: null,
    },
    {
      label: 'التقييمات والمراجعات',
      icon: <Ionicons name="star-outline" size={20} color="#9884b4" />,
      href: '/more/reviews',
      permission: null,
    },
    {
      label: 'إدارة الخبيرات',
      icon: <MaterialIcons name="people-outline" size={20} color="#9884b4" />,
      href: '/more/staff',
      permission: 'manage_experts' as const,
    },
    {
      label: 'Analytics',
      icon: <Ionicons name="bar-chart-outline" size={20} color="#9884b4" />,
      href: '/more/analytics',
      permission: 'view_all_reports' as const,
    },
    {
      label: 'Inventory',
      icon: <FontAwesome5 name="boxes" size={18} color="#9884b4" />,
      href: '/more/inventory',
      permission: 'manage_inventory' as const,
    },
    {
      label: 'Vouchers',
      icon: <Entypo name="ticket" size={20} color="#9884b4" />,
      href: '/more/vouchers',
      permission: null,
    },
    {
      label: 'Subscription',
      icon: <Ionicons name="star" size={20} color="#9884b4" />,
      href: '/more/subscription',
      permission: 'manage_subscriptions' as const,
    },
    {
      label: 'Accounting Service',
      icon: <Ionicons name="calculator" size={20} color="#9884b4" />,
      href: '/more/accounting',
      permission: null,
    },
    {
      label: 'Setup Wizard',
      icon: <Ionicons name="settings-outline" size={20} color="#9884b4" />,
      href: '/more/setup',
      permission: 'manage_settings' as const,
    },
    {
      label: 'المحفظة',
      icon: <Ionicons name="wallet-outline" size={20} color="#9884b4" />,
      href: '/more/wallet',
      permission: null,
      adminOnly: true,
    },
  ];

  const options = allOptions.filter((option) => {
    if ((option as { adminOnly?: boolean }).adminOnly && !isAdmin) {
      return false;
    }
    if (!option.permission) return true;
    return hasPermission(option.permission);
  });

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <AppHeader />
      <View style={styles.header}>
        <Text style={styles.headerTitle}>المزيد</Text>
      </View>
      <ScrollView contentContainerStyle={styles.list}>
        {options.map(({ label, icon, href }) => (
          <Link key={label} href={href} asChild>
            <TouchableOpacity style={styles.option}>
              <View style={styles.icon}>{icon}</View>
              <Text style={styles.label}>{label}</Text>
            </TouchableOpacity>
          </Link>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '600',
    color: '#333',
  },
  list: {
    paddingBottom: 24,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomColor: '#eee',
    borderBottomWidth: 1,
  },
  icon: {
    width: 28,
    alignItems: 'center',
  },
  label: {
    flex: 1,
    fontSize: 16,
    color: '#444',
  },
});
