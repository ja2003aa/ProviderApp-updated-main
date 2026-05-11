import React from 'react';
import { View, StyleSheet, ViewStyle, TouchableOpacity } from 'react-native';
import { DesignSystem } from '../../utils/designSystem';

type CardVariant = 'default' | 'elevated';

interface CardProps {
  children: React.ReactNode;
  variant?: CardVariant;
  onPress?: () => void;
  style?: ViewStyle;
  padding?: number;
}

export function Card({ children, variant = 'default', onPress, style, padding }: CardProps) {
  const { colors, shadows, borderRadius, spacing } = DesignSystem;

  const getVariantStyles = (): ViewStyle => {
    if (variant === 'elevated') {
      return {
        ...shadows.md,
        backgroundColor: colors.surfaceElevated,
        borderWidth: 0,
      } as ViewStyle;
    }
    return {
      ...shadows.sm,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderLight,
    } as ViewStyle;
  };

  const cardStyle: ViewStyle = {
    borderRadius: borderRadius.xl,
    padding: padding !== undefined ? padding : spacing.base,
    ...getVariantStyles(),
  };

  if (onPress) {
    return (
      <TouchableOpacity
        style={[cardStyle, style]}
        onPress={onPress}
        activeOpacity={0.7}
      >
        {children}
      </TouchableOpacity>
    );
  }

  return (
    <View style={[cardStyle, style]}>
      {children}
    </View>
  );
}


