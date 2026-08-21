import React from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { DesignSystem } from '../../utils/designSystem';

type Props = {
  children: React.ReactNode;
  style?: ViewStyle;
};

export function AuthScreenShell({ children, style }: Props) {
  return (
    <View style={[styles.root, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: DesignSystem.colors.screenGrouped,
  },
});
