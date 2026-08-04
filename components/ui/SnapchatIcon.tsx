import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

type SnapchatIconProps = {
  /** Outer yellow circle diameter */
  size?: number;
};

export function SnapchatIcon({ size = 24 }: SnapchatIconProps) {
  const iconSize = Math.round(size * 0.58);

  return (
    <View
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
        },
      ]}
    >
      <Ionicons name="logo-snapchat" size={iconSize} color="#FFFFFF" />
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    backgroundColor: '#FFFC00',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
