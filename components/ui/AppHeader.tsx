import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DesignSystem } from '../../utils/designSystem';

/**
 * AppHeader — شريط علوي رفيع بلون التطبيق تحت شريط الحالة فقط (بدون شعار أو صف إضافي).
 */
export function AppHeader() {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[styles.statusBarFill, { height: Math.max(insets.top, 0) }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

const styles = StyleSheet.create({
  statusBarFill: {
    width: '100%',
    backgroundColor: DesignSystem.colors.primary,
  },
});
