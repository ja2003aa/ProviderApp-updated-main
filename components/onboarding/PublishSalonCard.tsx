import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignSystem } from '../../utils/designSystem';
import { useSalonPublishGate } from '../../hooks/useSalonPublishGate';

const ACCENT = DesignSystem.colors.primary;

type Props = {
  stylistId: string;
  variant?: 'home' | 'booking';
};

function confirmPublish(onConfirm: () => void) {
  Alert.alert(
    'انشري صفحتك؟',
    'بعد النشر تظهرين للعميلات وتستقبلين الحجوزات. لا يمكن إخفاء الصفحة من التطبيق. الإيقاف لاحقاً يكون بإيقاف تجديد الاشتراك.',
    [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'انشري صفحتك', onPress: onConfirm },
    ]
  );
}

export function PublishSalonCard({ stylistId, variant = 'home' }: Props) {
  const { canPublish, publishing, publish } = useSalonPublishGate(stylistId);

  if (!canPublish) return null;

  const handlePress = () => {
    if (publishing) return;
    confirmPublish(() => {
      void publish().catch(() => {
        Alert.alert('تعذر النشر', 'حاول مرة أخرى. إذا تكرر الخطأ تواصلي مع زينة.');
      });
    });
  };

  if (variant === 'home') {
    return (
      <View style={styles.homeCard}>
        <View style={styles.homeIcon}>
          <Ionicons name="earth-outline" size={22} color={ACCENT} />
        </View>
        <View style={styles.homeText}>
          <Text style={styles.homeTitle}>صفحتك جاهزة؟ انشريها للعميلات</Text>
          <Text style={styles.homeSubtitle}>
            بعد النشر تظهرين في التطبيق وتستقبلين الحجوزات. هذا الزر مرة واحدة.
          </Text>
        </View>
        <TouchableOpacity
          style={styles.homeButton}
          onPress={handlePress}
          disabled={publishing}
          activeOpacity={0.85}
        >
          {publishing ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.homeButtonText}>انشري صفحتك</Text>
          )}
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.bookingBox}>
      <Ionicons name="earth-outline" size={22} color={ACCENT} />
      <Text style={styles.bookingText}>
        انشري صفحتك حتى يظهر رابط الحجز للعميلات. الزر يُستخدم مرة واحدة.
      </Text>
      <TouchableOpacity
        style={styles.bookingButton}
        onPress={handlePress}
        disabled={publishing}
        activeOpacity={0.85}
      >
        {publishing ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <>
            <Ionicons name="checkmark-circle-outline" size={18} color="#fff" />
            <Text style={styles.bookingButtonText}>انشري صفحتك</Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  homeCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e8e0f0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  homeIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#f4eef8',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  homeText: {
    marginBottom: 12,
  },
  homeTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2d2733',
    textAlign: 'left',
    marginBottom: 4,
  },
  homeSubtitle: {
    fontSize: 13,
    color: '#6b6374',
    lineHeight: 20,
    textAlign: 'left',
  },
  homeButton: {
    backgroundColor: ACCENT,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  homeButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
  bookingBox: {
    gap: 10,
    backgroundColor: '#f9fafb',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e5e5ea',
  },
  bookingText: {
    fontSize: 13,
    color: '#6b6374',
    textAlign: 'left',
    lineHeight: 20,
  },
  bookingButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: ACCENT,
    paddingVertical: 12,
    borderRadius: 10,
  },
  bookingButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
});
