import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useSubscriptionAccess } from '../../context/SubscriptionAccessContext';
import { DesignSystem } from '../../utils/designSystem';

export function SubscriptionLockOverlay() {
  const { signOut } = useAuth();
  const { isOwner, openBillingPortal } = useSubscriptionAccess();
  const [signingOut, setSigningOut] = React.useState(false);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={() => {}}
      statusBarTranslucent
    >
      <View style={styles.overlay} pointerEvents="auto">
        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <Ionicons name="lock-closed" size={28} color="#fff" />
          </View>
          <Text style={styles.title}>التطبيق مقفل</Text>
          <Text style={styles.body}>
            انتهى الاشتراك وما بقي مواعيد قائمة. جددي الاشتراك عشان ترجعين تستخدمين
            التطبيق وتظهرين للعميلات.
          </Text>
          {isOwner ? (
            <Pressable style={styles.cta} onPress={openBillingPortal}>
              <Text style={styles.ctaText}>تفعيل الاشتراك</Text>
            </Pressable>
          ) : (
            <Text style={styles.helper}>تواصلي مع صاحبة النشاط لتجديد الاشتراك.</Text>
          )}
          <Pressable onPress={handleSignOut} style={styles.signOut} disabled={signingOut}>
            {signingOut ? (
              <ActivityIndicator color={DesignSystem.colors.textSecondary} />
            ) : (
              <Text style={styles.signOutText}>تسجيل الخروج</Text>
            )}
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 10, 35, 0.62)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: DesignSystem.borderRadius['3xl'],
    paddingHorizontal: 22,
    paddingVertical: 28,
    alignItems: 'center',
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: DesignSystem.colors.error,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontFamily: DesignSystem.typography.fontFamily.bold,
    fontSize: 20,
    color: DesignSystem.colors.textPrimary,
    textAlign: 'center',
    marginBottom: 8,
  },
  body: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: 15,
    color: DesignSystem.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 20,
  },
  cta: {
    backgroundColor: DesignSystem.colors.error,
    borderRadius: DesignSystem.borderRadius.xl,
    paddingVertical: 14,
    paddingHorizontal: 24,
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  ctaText: {
    fontFamily: DesignSystem.typography.fontFamily.bold,
    fontSize: 16,
    color: '#fff',
  },
  helper: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: 14,
    color: DesignSystem.colors.textSecondary,
    textAlign: 'center',
  },
  signOut: {
    marginTop: 16,
    paddingVertical: 6,
  },
  signOutText: {
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: 15,
    color: DesignSystem.colors.textSecondary,
    textDecorationLine: 'underline',
  },
});
