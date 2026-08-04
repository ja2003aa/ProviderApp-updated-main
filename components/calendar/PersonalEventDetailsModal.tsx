import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GlassModal } from '../ui';
import { DesignSystem } from '../../utils/designSystem';
import type { CalendarEvent } from '../../types/calendar';
import {
  buildPersonalEventWhatsAppMessage,
  buildPersonalEventWhatsAppUrl,
  formatPersonalEventDate,
  formatPersonalEventTimeRange,
  getPersonalEventDisplayTitle,
} from '../../lib/calendar/personalEvent';
import {
  DETAILS_MODAL_FROST_OPACITY,
  eventDetailsModalStyles as styles,
} from './eventDetailsModalTheme';

type PersonalEventDetailsModalProps = {
  visible: boolean;
  onClose: () => void;
  event: CalendarEvent | null;
  artistName: string;
  salonName?: string;
  canEdit: boolean;
  canDelete: boolean;
  onEdit: () => void;
  onDelete: () => void;
};

function ModalTitle({ title }: { title: string }) {
  return (
    <View style={styles.header}>
      <Text style={styles.title}>{title}</Text>
    </View>
  );
}

function InfoRow({
  icon,
  value,
  isLast,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  value: string;
  isLast?: boolean;
}) {
  return (
    <View style={[styles.infoRow, isLast && styles.infoRowLast]}>
      <View style={styles.infoIconWrap}>
        <Ionicons name={icon} size={16} color={DesignSystem.colors.calendarSecondary} />
      </View>
      <Text style={styles.infoText} numberOfLines={3}>{value}</Text>
    </View>
  );
}

export function PersonalEventDetailsModal({
  visible,
  onClose,
  event,
  artistName,
  salonName,
  canEdit,
  canDelete,
  onEdit,
  onDelete,
}: PersonalEventDetailsModalProps) {
  if (!visible || !event) return null;

  const title = event.personalEventTitle || event.title || 'حدث شخصي';
  const place = event.personalEventPlace?.trim() || '—';
  const person = event.personalEventPerson?.trim() || '—';
  const displayTitle = getPersonalEventDisplayTitle(event);

  const handleWhatsApp = async () => {
    const message = buildPersonalEventWhatsAppMessage({
      artistName,
      eventTitle: title,
      placeName: place === '—' ? '' : place,
      personName: person === '—' ? '' : person,
      start: event.start,
      end: event.end,
      salonName,
    });
    const url = buildPersonalEventWhatsAppUrl(message);
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) {
        Alert.alert('تعذر المشاركة', 'تطبيق واتساب غير متوفر على هذا الجهاز.');
        return;
      }
      await Linking.openURL(url);
    } catch {
      Alert.alert('تعذر المشاركة', 'حدث خطأ أثناء فتح واتساب.');
    }
  };

  const handleDelete = () => {
    Alert.alert('حذف الحدث الشخصي', 'سيتم فتح الوقت للحجوزات مرة أخرى.', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'حذف', style: 'destructive', onPress: onDelete },
    ]);
  };

  return (
    <GlassModal
      visible={visible}
      onClose={onClose}
      style={styles.modal}
      contentPadding={14}
      frostOpacity={DETAILS_MODAL_FROST_OPACITY}
    >
      <View style={styles.modalContent}>
        <ModalTitle title="تفاصيل الحدث" />

        <View style={styles.hero}>
          <Text style={styles.heroTitle} numberOfLines={2}>{displayTitle}</Text>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          bounces={false}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>التفاصيل</Text>
            <View style={styles.sectionCard}>
              <InfoRow icon="calendar-outline" value={formatPersonalEventDate(event.start)} />
              <InfoRow
                icon="time-outline"
                value={formatPersonalEventTimeRange(event.start, event.end)}
              />
              <InfoRow icon="location-outline" value={place} />
              <InfoRow icon="person-outline" value={person} isLast />
            </View>
          </View>

          <View style={styles.detailsIconActions}>
            <TouchableOpacity
              style={styles.detailsIconButton}
              onPress={handleWhatsApp}
              activeOpacity={0.7}
              accessibilityLabel="مشاركة على واتساب"
            >
              <Ionicons name="logo-whatsapp" size={20} color="#1B9E4B" />
            </TouchableOpacity>

            {canEdit ? (
              <TouchableOpacity
                style={styles.detailsIconButton}
                onPress={onEdit}
                activeOpacity={0.7}
                accessibilityLabel="تعديل الحدث"
              >
                <Ionicons
                  name="create-outline"
                  size={20}
                  color={DesignSystem.colors.primary}
                />
              </TouchableOpacity>
            ) : null}

            {canDelete ? (
              <TouchableOpacity
                style={styles.detailsIconButton}
                onPress={handleDelete}
                activeOpacity={0.7}
                accessibilityLabel="حذف الحدث"
              >
                <Ionicons
                  name="trash-outline"
                  size={20}
                  color={DesignSystem.colors.error}
                />
              </TouchableOpacity>
            ) : null}
          </View>
        </ScrollView>
      </View>
    </GlassModal>
  );
}
