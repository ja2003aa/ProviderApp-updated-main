import React, { useId } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import type { BookingStatus } from '../../types/calendar';
import type { BookingStatusOption } from '../../lib/calendar/bookingStatusOptions';
import { DesignSystem } from '../../utils/designSystem';

const GLOW_SIZE = 64;
const ICON_SIZE = 24;

function getStatusColor(status?: string) {
  switch (status) {
    case 'confirmed':
      return '#2196F3';
    case 'in_progress':
      return '#FF9800';
    case 'completed':
      return '#4CAF50';
    case 'no_show':
      return '#F44336';
    case 'cancelled_by_user':
    case 'cancelled_by_provider':
      return '#9E9E9E';
    default:
      return '#2196F3';
  }
}

function SoftGlowCircle({
  color,
  isActive,
  children,
}: {
  color: string;
  isActive: boolean;
  children: React.ReactNode;
}) {
  const gradientId = useId().replace(/:/g, '');

  return (
    <View style={styles.glowWrap}>
      <Svg width={GLOW_SIZE} height={GLOW_SIZE} style={StyleSheet.absoluteFillObject}>
        <Defs>
          <RadialGradient id={gradientId} cx="50%" cy="50%" r="50%">
            <Stop
              offset="0%"
              stopColor={color}
              stopOpacity={isActive ? 0.5 : 0.28}
            />
            <Stop
              offset="42%"
              stopColor={color}
              stopOpacity={isActive ? 0.22 : 0.1}
            />
            <Stop offset="78%" stopColor={color} stopOpacity={isActive ? 0.06 : 0.03} />
            <Stop offset="100%" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle
          cx={GLOW_SIZE / 2}
          cy={GLOW_SIZE / 2}
          r={GLOW_SIZE / 2}
          fill={`url(#${gradientId})`}
        />
      </Svg>
      <View
        style={[
          styles.iconCore,
          isActive && { backgroundColor: `${color}22` },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

function StatusOptionChip({
  option,
  isActive,
  onPress,
}: {
  option: BookingStatusOption;
  isActive: boolean;
  onPress: () => void;
}) {
  const color = getStatusColor(option.status);
  const iconColor = option.enabled
    ? color
    : DesignSystem.colors.textLight;

  return (
    <TouchableOpacity
      style={[styles.optionChip, !option.enabled && styles.optionChipDisabled]}
      onPress={onPress}
      disabled={!option.enabled}
      activeOpacity={option.enabled ? 0.7 : 1}
    >
      <SoftGlowCircle color={color} isActive={isActive}>
        <Ionicons name={option.icon} size={ICON_SIZE} color={iconColor} />
      </SoftGlowCircle>
      <Text
        style={[
          styles.optionChipLabel,
          isActive && { color, fontFamily: DesignSystem.typography.fontFamily.semiBold },
          !option.enabled && styles.optionChipLabelDisabled,
        ]}
        numberOfLines={2}
      >
        {option.label}
      </Text>
    </TouchableOpacity>
  );
}

type BookingStatusChipsProps = {
  options: BookingStatusOption[];
  currentStatus: BookingStatus;
  onSelect: (option: BookingStatusOption) => void;
};

export function BookingStatusChips({ options, currentStatus, onSelect }: BookingStatusChipsProps) {
  return (
    <View style={styles.statusOptionsRow}>
      {options.map((statusOption) => (
        <StatusOptionChip
          key={statusOption.status}
          option={statusOption}
          isActive={currentStatus === statusOption.status}
          onPress={() => onSelect(statusOption)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  statusOptionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    justifyContent: 'center',
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  optionChip: {
    flex: 1,
    minWidth: 68,
    maxWidth: 92,
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 2,
    gap: 4,
  },
  optionChipDisabled: {
    opacity: 0.4,
  },
  glowWrap: {
    width: GLOW_SIZE,
    height: GLOW_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCore: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionChipLabel: {
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: 11,
    color: DesignSystem.colors.textPrimary,
    textAlign: 'center',
    lineHeight: 15,
  },
  optionChipLabelDisabled: {
    color: DesignSystem.colors.textTertiary,
  },
});
