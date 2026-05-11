import { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Modal, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, useRouter } from 'expo-router';
import { Ionicons, MaterialIcons, FontAwesome5, Entypo } from '@expo/vector-icons';
import { useAuth } from '../../../context/AuthContext';
import { usePermissions } from '../../../hooks/usePermissions';
import { authApi } from '../../../lib/auth/mock';
import { AppHeader } from '../../../components/ui';

export default function MoreMenu() {
  const { user, setUser, refreshUser } = useAuth();
  const { isAdmin, isEmployee, hasPermission } = usePermissions();
  const [switchAccountOpen, setSwitchAccountOpen] = useState(false);
  const router = useRouter();
  
  // Employees can access the more menu now (they'll see Settings and Account Management)

  const allOptions = [
    {
      label: 'إدارة الحساب',
      icon: <Ionicons name="person-outline" size={20} color="#9884b4" />,
      href: '/more/profile',
      permission: null, // Available to all
    },
    {
      label: 'الإعدادات',
      icon: <Ionicons name="settings-outline" size={20} color="#9884b4" />,
      href: '/more/settings',
      permission: null, // Available to all
    },
    {
      label: 'الخدمات',
      icon: <Ionicons name="construct-outline" size={20} color="#9884b4" />,
      href: '/more/services',
      permission: null, // Available to all
    },
    {
      label: 'التقييمات والمراجعات',
      icon: <Ionicons name="star-outline" size={20} color="#9884b4" />,
      href: '/more/reviews',
      permission: null, // Available to all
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
      permission: null, // Will be filtered by isAdmin check
      adminOnly: true, // Custom flag for admin-only access
    },
  ];

  // Filter options based on permissions and admin-only flag
  const options = allOptions.filter((option) => {
    // Check admin-only flag
    if ((option as any).adminOnly && !isAdmin) {
      return false;
    }
    // Check permission
    if (!option.permission) return true;
    return hasPermission(option.permission);
  });

  const allUsers = authApi.getAllUsers();

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <AppHeader />
      <View style={styles.headerRow}>
        <Text style={styles.header}>المزيد</Text>
        <TouchableOpacity onPress={() => setSwitchAccountOpen(true)} style={styles.switchAccountBtn}>
          <Ionicons name="swap-horizontal-outline" size={20} color="#9884b4" />
          <Text style={styles.switchAccountText}>{user?.name || 'غير محدد'}</Text>
        </TouchableOpacity>
      </View>
      <ScrollView>
        {options.map(({ label, icon, href }) => (
          <Link key={label} href={href} asChild>
            <TouchableOpacity style={styles.option}>
              <View style={styles.icon}>{icon}</View>
              <Text style={styles.label}>{label}</Text>
            </TouchableOpacity>
          </Link>
        ))}
      </ScrollView>

      {/* Switch Account Modal */}
      <Modal visible={switchAccountOpen} transparent animationType="fade" onRequestClose={() => setSwitchAccountOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>تبديل الحساب</Text>
              <TouchableOpacity onPress={() => setSwitchAccountOpen(false)}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              {allUsers.map((u) => (
                <TouchableOpacity
                  key={u.id}
                  style={[styles.userOption, user?.id === u.id && styles.userOptionActive]}
                  onPress={() => {
                    try {
                      setUser(u.id);
                      setSwitchAccountOpen(false);
                      Alert.alert('تم التبديل', `تم التبديل إلى حساب ${u.name}`);
                    } catch (error) {
                      Alert.alert('خطأ', 'تعذّر التبديل إلى هذا الحساب');
                    }
                  }}
                >
                  <View style={styles.userInfo}>
                    <Text style={styles.userName}>{u.name}</Text>
                    <Text style={styles.userRole}>{u.role === 'admin' ? 'مديرة النظام' : 'خبيرة'}</Text>
                  </View>
                  {user?.id === u.id && <Ionicons name="checkmark-circle" size={20} color="#9884b4" />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  logoHeader: {
    alignItems: 'center',
    paddingTop: 20,
    paddingBottom: 16,
  },
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    fontSize: 22,
    fontWeight: '600',
    color: '#333',
    textAlign: 'right',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    marginBottom: 20,
  },
  switchAccountBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(152, 132, 180, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(152, 132, 180, 0.3)',
  },
  switchAccountText: {
    fontSize: 13,
    color: '#9884b4',
    fontFamily: 'System',
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 20,
    width: '85%',
    maxHeight: '70%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
  },
  modalBody: {
    maxHeight: 400,
  },
  userOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  userOptionActive: {
    backgroundColor: 'rgba(152, 132, 180, 0.05)',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 4,
  },
  userRole: {
    fontSize: 13,
    color: '#666',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomColor: '#eee',
    borderBottomWidth: 1,
  },
  icon: {
    width: 28,
    marginLeft: 16,
  },
  label: {
    fontSize: 16,
    color: '#444',
    textAlign: 'right',
  },
});
