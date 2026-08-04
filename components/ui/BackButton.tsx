import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

type Props = {
  onPress: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  hitSlop?: { top: number; bottom: number; left: number; right: number };
  iconColor?: string;
  size?: number;
  iconSize?: number;
};

const DEFAULT_HIT_SLOP = { top: 8, bottom: 8, left: 6, right: 4 };

/** زر رجوع موحّد: دائرة بيضاء + chevron */
export function BackButton({
  onPress,
  accessibilityLabel = 'رجوع',
  style,
  hitSlop = DEFAULT_HIT_SLOP,
  iconColor = '#333333',
  size = 34,
  iconSize = 22,
}: Props) {
  const radius = size / 2;

  return (
    <Pressable
      onPress={onPress}
      hitSlop={hitSlop}
      style={[styles.btn, style]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <View
        style={[
          styles.circle,
          { width: size, height: size, borderRadius: radius },
        ]}
      >
        <Ionicons
          name="chevron-back"
          size={iconSize}
          color={iconColor}
          style={styles.icon}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexShrink: 0,
  },
  circle: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0, 0, 0, 0.08)',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 2,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  icon: {
    transform: [{ scaleX: -1 }],
  },
});
