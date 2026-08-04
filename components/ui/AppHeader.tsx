import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DesignSystem } from '../../utils/designSystem';

type AppHeaderProps = {
  /** يطابق خلفية الشاشة — الافتراضي رمادي المجموعات */
  backgroundColor?: string;
};

/**
 * AppHeader — شريط علوي رفيع تحت شريط الحالة فقط (بدون شعار أو صف إضافي).
 */
export function AppHeader({
  backgroundColor = DesignSystem.colors.screenGrouped,
}: AppHeaderProps) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[styles.statusBarFill, { height: Math.max(insets.top, 0), backgroundColor }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

const styles = StyleSheet.create({
  statusBarFill: {
    width: '100%',
  },
});
