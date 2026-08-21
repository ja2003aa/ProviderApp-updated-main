import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSubscriptionAccess } from '../../context/SubscriptionAccessContext';
import { DesignSystem } from '../../utils/designSystem';

export function SubscriptionExpiredBanner() {
  const insets = useSafeAreaInsets();
  const { isOwner, openBillingPortal } = useSubscriptionAccess();

  return (
    <View style={[styles.wrap, { paddingTop: Math.max(insets.top, 8) }]}>
      <View style={styles.row}>
        <Ionicons name="warning" size={18} color="#fff" />
        <View style={styles.textCol}>
          <Text style={styles.title}>انتهى الاشتراك</Text>
          <Text style={styles.subtitle}>
            {isOwner
              ? 'ما تظهرين للعميلات ولا تستقبلين حجوزات جديدة. جددي الاشتراك للرجوع.'
              : 'الحساب غير مشترك. تواصلي مع صاحبة النشاط لتجديد الاشتراك.'}
          </Text>
        </View>
        {isOwner ? (
          <Pressable onPress={openBillingPortal} hitSlop={8} style={styles.cta}>
            <Text style={styles.ctaText}>تفعيل</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: DesignSystem.colors.error,
    paddingBottom: 10,
    paddingHorizontal: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  textCol: {
    flex: 1,
  },
  title: {
    fontFamily: DesignSystem.typography.fontFamily.bold,
    fontSize: 14,
    color: '#fff',
    textAlign: 'right',
  },
  subtitle: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: 12,
    color: 'rgba(255,255,255,0.92)',
    textAlign: 'right',
    marginTop: 2,
    lineHeight: 18,
  },
  cta: {
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  ctaText: {
    fontFamily: DesignSystem.typography.fontFamily.bold,
    fontSize: 13,
    color: DesignSystem.colors.error,
  },
});
