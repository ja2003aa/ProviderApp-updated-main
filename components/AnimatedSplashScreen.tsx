import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  runOnJS,
  Easing,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { DesignSystem } from '../utils/designSystem';

const LOGO_FADE_DURATION = 1200;
const HOLD_WHITE_DURATION = 300;
const SCREEN_FADE_DURATION = 900;

interface AnimatedSplashScreenProps {
  isAppReady: boolean;
  children: React.ReactNode;
  onAnimationComplete?: () => void;
}

export function AnimatedSplashScreen({
  isAppReady,
  children,
  onAnimationComplete,
}: AnimatedSplashScreenProps) {
  const [showSplash, setShowSplash] = useState(true);

  const logoOpacity = useSharedValue(1);
  const logoScale = useSharedValue(1.5);
  const screenOpacity = useSharedValue(1);

  const finishSplash = () => {
    setShowSplash(false);
    onAnimationComplete?.();
  };

  useEffect(() => {
    if (!isAppReady) return;

    logoOpacity.value = withTiming(0, {
      duration: LOGO_FADE_DURATION,
      easing: Easing.in(Easing.quad),
    });

    logoScale.value = withTiming(2.5, {
      duration: LOGO_FADE_DURATION,
      easing: Easing.in(Easing.cubic),
    });

    screenOpacity.value = withDelay(
      LOGO_FADE_DURATION + HOLD_WHITE_DURATION,
      withTiming(
        0,
        {
          duration: SCREEN_FADE_DURATION,
          easing: Easing.inOut(Easing.quad),
        },
        (finished) => {
          if (finished) {
            runOnJS(finishSplash)();
          }
        }
      )
    );

    const fallback = setTimeout(
      finishSplash,
      LOGO_FADE_DURATION + HOLD_WHITE_DURATION + SCREEN_FADE_DURATION + 80
    );

    return () => clearTimeout(fallback);
  }, [isAppReady]);

  const animatedLogoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  const animatedScreenStyle = useAnimatedStyle(() => ({
    opacity: screenOpacity.value,
  }));

  return (
    <View style={styles.root}>
      {/* المحتوى يبقى مركّباً للتنقّل، ويُفعَّل اللمس فقط بعد اختفاء الشعار */}
      <View
        style={styles.childrenFill}
        pointerEvents={showSplash ? 'none' : 'auto'}
        accessibilityElementsHidden={showSplash}
        importantForAccessibility={showSplash ? 'no-hide-descendants' : 'auto'}
      >
        {children}
      </View>

      {showSplash ? (
        <Animated.View style={[styles.screen, animatedScreenStyle]} pointerEvents="auto">
          <Animated.View style={animatedLogoStyle} pointerEvents="none">
            <Svg width={200} height={200} viewBox="0 0 100 100">
              <Path
                d="M 50 50 C 50 35, 35 25, 25 30 C 15 35, 20 50, 25 60 C 30 70, 45 70, 50 50 Z"
                fill="none"
                stroke={DesignSystem.colors.primary}
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <Path
                d="M 50 50 C 65 50, 75 35, 70 25 C 65 15, 50 20, 40 25 C 30 30, 35 45, 50 50 Z"
                fill="none"
                stroke={DesignSystem.colors.primary}
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <Path
                d="M 50 50 C 50 65, 65 75, 75 70 C 85 65, 80 50, 75 40 C 70 30, 55 30, 50 50 Z"
                fill="none"
                stroke={DesignSystem.colors.primary}
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <Path
                d="M 50 50 C 35 50, 25 65, 30 75 C 35 85, 50 80, 60 75 C 70 70, 65 55, 50 50 Z"
                fill="none"
                stroke={DesignSystem.colors.primary}
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </Animated.View>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  childrenFill: {
    flex: 1,
  },
  screen: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 999,
    overflow: 'visible',
  },
});
