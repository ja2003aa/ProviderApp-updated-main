import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { DesignSystem } from '../../utils/designSystem';

const ACCENT = DesignSystem.colors.primary;
const ACCENT_DARK = DesignSystem.colors.primaryDark;
const ACCENT_LIGHT = DesignSystem.colors.primaryLight;

type MeshBlobProps = {
  size: number;
  color: string;
  top: number;
  left: number;
  durationMs: number;
  xRange: [number, number];
  yRange: [number, number];
  scaleRange: [number, number];
};

function MeshBlob({
  size,
  color,
  top,
  left,
  durationMs,
  xRange,
  yRange,
  scaleRange,
}: MeshBlobProps) {
  const drift = useSharedValue(0);

  useEffect(() => {
    drift.value = withRepeat(
      withTiming(1, { duration: durationMs, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
  }, [drift, durationMs]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(drift.value, [0, 1], xRange) },
      { translateY: interpolate(drift.value, [0, 1], yRange) },
      { scale: interpolate(drift.value, [0, 1], scaleRange) },
    ],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.blob,
        animatedStyle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          top,
          left,
          backgroundColor: color,
        },
      ]}
    />
  );
}

/** Soft animated mesh gradient backdrop for auth screens. */
export function AuthMeshBackground() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={['#5f5272', ACCENT_DARK, ACCENT, '#8f7cab', '#6d5f84']}
        locations={[0, 0.28, 0.52, 0.78, 1]}
        start={{ x: 0.05, y: 0 }}
        end={{ x: 0.95, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <MeshBlob
        size={320}
        color="rgba(255, 255, 255, 0.11)"
        top={-90}
        left={-70}
        durationMs={18000}
        xRange={[-12, 28]}
        yRange={[8, -22]}
        scaleRange={[1, 1.1]}
      />
      <MeshBlob
        size={280}
        color="rgba(232, 214, 248, 0.16)"
        top={120}
        left={180}
        durationMs={22000}
        xRange={[18, -24]}
        yRange={[-14, 20]}
        scaleRange={[1.04, 0.96]}
      />
      <MeshBlob
        size={360}
        color="rgba(122, 106, 148, 0.45)"
        top={420}
        left={-120}
        durationMs={26000}
        xRange={[-20, 16]}
        yRange={[12, -18]}
        scaleRange={[0.98, 1.08]}
      />
      <MeshBlob
        size={240}
        color="rgba(255, 255, 255, 0.08)"
        top={560}
        left={120}
        durationMs={20000}
        xRange={[10, -18]}
        yRange={[-10, 14]}
        scaleRange={[1, 1.06]}
      />
      <MeshBlob
        size={200}
        color={`${ACCENT_LIGHT}55`}
        top={280}
        left={40}
        durationMs={15000}
        xRange={[-16, 12]}
        yRange={[6, -12]}
        scaleRange={[1.02, 0.94]}
      />

      <LinearGradient
        colors={['rgba(255,255,255,0.06)', 'transparent', 'rgba(42,32,58,0.18)']}
        locations={[0, 0.45, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  blob: {
    position: 'absolute',
  },
});
