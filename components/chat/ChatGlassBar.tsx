import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';

type Props = {
  children: React.ReactNode;
  style?: ViewStyle;
  edge?: 'top' | 'bottom';
};

const BLUR_INTENSITY = Platform.OS === 'ios' ? 72 : 48;
const BLUR_TINT = Platform.OS === 'ios' ? ('systemChromeMaterialLight' as const) : ('light' as const);

/** شريط زجاجي — نفس بنية GlassModal: BlurView يغلّف المحتوى */
export function ChatGlassBar({ children, style, edge }: Props) {
  return (
    <View
      style={[
        styles.shell,
        edge === 'top' ? styles.shellTop : edge === 'bottom' ? styles.shellBottom : null,
      ]}
      needsOffscreenAlphaCompositing={Platform.OS === 'ios'}
    >
      <BlurView
        intensity={BLUR_INTENSITY}
        tint={BLUR_TINT}
        blurReductionFactor={2}
        {...(Platform.OS === 'android'
          ? { experimentalBlurMethod: 'dimezisBlurView' as const }
          : {})}
        style={styles.blurFill}
      >
        <LinearGradient
          colors={['rgba(255, 255, 255, 0.22)', 'rgba(255, 255, 255, 0.10)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={StyleSheet.absoluteFillObject}
        />
        <LinearGradient
          colors={['rgba(255, 255, 255, 0.35)', 'rgba(255, 255, 255, 0.0)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 0.5 }}
          style={styles.highlight}
        />
        <View style={styles.glassBorder} pointerEvents="none" />
        <View style={[styles.content, style]}>{children}</View>
      </BlurView>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    overflow: 'hidden',
    backgroundColor: Platform.OS === 'android' ? 'rgba(255, 255, 255, 0.14)' : 'transparent',
  },
  shellTop: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.65)',
  },
  shellBottom: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.65)',
  },
  blurFill: {
    width: '100%',
  },
  highlight: {
    ...StyleSheet.absoluteFillObject,
    bottom: undefined,
    height: '50%',
  },
  glassBorder: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.45)',
  },
  content: {
    zIndex: 2,
  },
});
