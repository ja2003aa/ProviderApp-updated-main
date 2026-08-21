import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Share, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { getStylistBookingUrl } from '../../lib/booking/bookingLink';
import { DesignSystem } from '../../utils/designSystem';
import { PublishSalonCard } from '../onboarding/PublishSalonCard';
import { usePermissions } from '../../hooks/usePermissions';

const ACCENT = DesignSystem.colors.primaryLight;

interface Props {
  stylistId: string;
}

type GateState = {
  isLive?: boolean;
  accountStatus?: string;
};

export function BookingLinkCard({ stylistId }: Props) {
  const { isAdmin, isEmployee } = usePermissions();
  const [gate, setGate] = useState<GateState | null>(null);

  useEffect(() => {
    if (!stylistId) return;
    const ref = doc(db, 'stylists', stylistId);
    const unsub = onSnapshot(ref, (snap) => {
      if (!snap.exists()) {
        setGate(null);
        return;
      }
      const d = snap.data();
      setGate({
        isLive: d.isLive,
        accountStatus: d.accountStatus,
      });
    });
    return () => unsub();
  }, [stylistId]);

  const isActive = useMemo(() => {
    if (!gate) return false;
    if (gate.accountStatus === 'waiting_documents') return false;
    // Booking link is customer-facing: only after first publish. Not an app lock.
    if (gate.isLive === false) return false;
    return true;
  }, [gate]);

  const bookingUrl = getStylistBookingUrl(stylistId);

  const handleCopy = async () => {
    try {
      await Share.share({ message: bookingUrl, title: 'رابط الحجز' });
    } catch {
      Alert.alert('رابط الحجز', bookingUrl);
    }
  };

  const canShowPublish = isAdmin && !isEmployee && gate?.isLive === false
    && gate.accountStatus !== 'waiting_documents';
  const waitingUnlock = gate?.accountStatus === 'waiting_documents';

  if (!gate) return null;

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>رابط الحجز الإلكتروني</Text>
      {isActive ? (
        <>
          <Text style={styles.hint}>
            شاركي هذا الرابط مع عميلاتك — يحجزن مباشرة ويظهر الحجز في تقويمك.
          </Text>
          <View style={styles.urlBox}>
            <Text style={styles.urlText} selectable>
              {bookingUrl}
            </Text>
          </View>
          <View style={styles.actions}>
            <TouchableOpacity style={styles.primaryBtn} onPress={handleCopy}>
              <Ionicons name="share-outline" size={18} color="#fff" />
              <Text style={styles.primaryBtnText}>نسخ / مشاركة الرابط</Text>
            </TouchableOpacity>
          </View>
        </>
      ) : canShowPublish ? (
        <PublishSalonCard stylistId={stylistId} variant="booking" />
      ) : (
        <View style={styles.lockedBox}>
          <Ionicons name="lock-closed-outline" size={22} color="#9b93a3" />
          <Text style={styles.lockedText}>
            {waitingUnlock
              ? 'رابط الحجز يظهر بعد ما تفتح زينة حسابك للسيت أب، ثم تنشرين صفحتك.'
              : 'رابط الحجز يظهر بعد نشر صفحتك للعميلات.'}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
    shadowColor: "#000000", shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2d2733',
    marginBottom: 8,
    textAlign: 'left',
  },
  hint: {
    fontSize: 13,
    color: '#6b6374',
    lineHeight: 20,
    marginBottom: 12,
    textAlign: 'left',
  },
  urlBox: {
    backgroundColor: '#f2f2f7',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e5e5ea',
    marginBottom: 12,
  },
  urlText: {
    fontSize: 12,
    color: '#333333',
    textAlign: 'left',
    writingDirection: 'ltr',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: ACCENT,
    paddingVertical: 12,
    borderRadius: 10,
  },
  primaryBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  lockedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#f9fafb',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e5e5ea',
  },
  lockedText: {
    flex: 1,
    fontSize: 13,
    color: '#6b6374',
    textAlign: 'left',
    lineHeight: 20,
  },
});
