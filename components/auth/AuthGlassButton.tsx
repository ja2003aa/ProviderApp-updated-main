import React from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';

const BLUR_INTENSITY = Platform.OS === 'ios' ? 28 : 22;

type Variant = 'primary' | 'secondary';

type Props = {
  onPress: () => void;
  children: React.ReactNode;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function AuthGlassButton({
  onPress,
  children,
  variant = 'primary',
  disabled = false,
  loading = false,
  style,
}: Props) {
  const isPrimary = variant === 'primary';
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.pressable,
        style,
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
      ]}
      accessibilityRole="button"
    >
      <View
        style={[styles.shell, isPrimary ? styles.shellPrimary : styles.shellSecondary]}
        needsOffscreenAlphaCompositing={Platform.OS === 'ios'}
      >
        <BlurView
          intensity={BLUR_INTENSITY}
          tint="light"
          blurReductionFactor={2}
          {...(Platform.OS === 'android'
            ? { experimentalBlurMethod: 'dimezisBlurView' as const }
            : {})}
          style={styles.blurFill}
        >
          <LinearGradient
            colors={
              isPrimary
                ? ['rgba(255, 255, 255, 0.34)', 'rgba(255, 255, 255, 0.14)']
                : ['rgba(255, 255, 255, 0.16)', 'rgba(255, 255, 255, 0.06)']
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={StyleSheet.absoluteFillObject}
          />
          <LinearGradient
            colors={['rgba(255, 255, 255, 0.42)', 'rgba(255, 255, 255, 0.0)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 0.55 }}
            style={styles.highlight}
          />
          <View
            pointerEvents="none"
            style={[styles.glassBorder, isPrimary ? styles.glassBorderPrimary : styles.glassBorderSecondary]}
          />
          <View style={styles.content}>
            {loading ? <ActivityIndicator color="#ffffff" /> : children}
          </View>
        </BlurView>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    marginBottom: 14,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  disabled: {
    opacity: 0.55,
  },
  shell: {
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: Platform.OS === 'android' ? 'rgba(255, 255, 255, 0.12)' : 'transparent',
  },
  shellPrimary: {
    shadowColor: '#ffffff',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  shellSecondary: {
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  blurFill: {
    width: '100%',
  },
  highlight: {
    ...StyleSheet.absoluteFillObject,
    bottom: undefined,
    height: '52%',
  },
  glassBorder: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  glassBorderPrimary: {
    borderColor: 'rgba(255, 255, 255, 0.72)',
  },
  glassBorderSecondary: {
    borderColor: 'rgba(255, 255, 255, 0.48)',
  },
  content: {
    zIndex: 2,
    paddingVertical: 16,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 54,
  },
});
