import React, { memo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { CalendarEvent } from '../../types/calendar';
import { AnimatedCard } from '../ui';
import { useNextAppointmentBadge } from '../../hooks/useNextAppointmentBadge';
import { ClientNameWithAvatarFromEvent } from '../clients/ClientNameWithAvatar';

const NEUTRAL = {
  fill: '#F5F5F7',
  border: '#E8E8ED',
  textSecondary: '#6B6B70',
  textTertiary: '#8E8E93',
};

function getTimeString(date: Date) {
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const period = hours >= 12 ? 'م' : 'ص';
  const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
  if (minutes === 0) {
    return `${displayHours} ${period}`;
  }
  return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
}

function formatTimeRange(start: Date, end: Date) {
  return `${getTimeString(start)} - ${getTimeString(end)}`;
}

export interface NextAppointmentCardProps {
  appointment: CalendarEvent;
  onPress: () => void;
}

export const NextAppointmentCard = memo(function NextAppointmentCard({
  appointment,
  onPress,
}: NextAppointmentCardProps) {
  const start = new Date(appointment.start);
  const end = new Date(appointment.end);
  const badgeText = useNextAppointmentBadge(start, end);

  const meta = `${formatTimeRange(start, end)}${
    appointment.serviceName ? ` · ${appointment.serviceName}` : ''
  }`;

  return (
    <AnimatedCard style={styles.card} onPress={onPress}>
      <View style={styles.topRow}>
        <Text style={styles.label}>الموعد القادم</Text>
        <View style={styles.topEnd}>
          {badgeText ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText} numberOfLines={2}>
                {badgeText}
              </Text>
            </View>
          ) : null}
          <Ionicons name="chevron-back" size={16} color={NEUTRAL.textTertiary} />
        </View>
      </View>

      <ClientNameWithAvatarFromEvent
        event={appointment}
        size={36}
        textStyle={styles.clientName}
        style={styles.clientNameRow}
        fallbackName={appointment.title || 'موعد قادم'}
        numberOfLines={1}
      />

      <View style={styles.metaRow}>
        <Ionicons name="time-outline" size={14} color={NEUTRAL.textTertiary} />
        <Text style={styles.metaText}>{meta}</Text>
      </View>
    </AnimatedCard>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 16,
    marginBottom: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: NEUTRAL.border,
    shadowColor: '#000000',
    shadowOpacity: 0.04,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 6,
    elevation: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 8,
  },
  label: {
    fontFamily: 'NotoNaskhArabic_500Medium',
    fontSize: 12,
    color: NEUTRAL.textTertiary,
    alignSelf: 'flex-start',
  },
  topEnd: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  badge: {
    backgroundColor: NEUTRAL.fill,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: NEUTRAL.border,
    maxWidth: 220,
    flexShrink: 1,
  },
  badgeText: {
    fontFamily: 'NotoNaskhArabic_500Medium',
    fontSize: 11,
    color: NEUTRAL.textSecondary,
    textAlign: 'center',
  },
  clientName: {
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 17,
    color: '#333333',
    textAlign: 'left',
  },
  clientNameRow: {
    marginBottom: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontFamily: 'NotoNaskhArabic_500Medium',
    fontSize: 12,
    color: NEUTRAL.textSecondary,
    textAlign: 'left',
    flex: 1,
  },
});
