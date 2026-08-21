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
import { Logo } from './ui/Logo';
import { DesignSystem } from '../utils/designSystem';

const LOGO_FADE_DURATION = 1200;
const HOLD_DURATION = 300;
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
      LOGO_FADE_DURATION + HOLD_DURATION,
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
      LOGO_FADE_DURATION + HOLD_DURATION + SCREEN_FADE_DURATION + 80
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
          <Animated.View style={[styles.logoWrap, animatedLogoStyle]} pointerEvents="none">
            <Logo size={120} finish="flat" color={DesignSystem.colors.primary} />
          </Animated.View>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#fff',
  },
  childrenFill: {
    flex: 1,
  },
  screen: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 999,
    overflow: 'hidden',
  },
  logoWrap: {
    zIndex: 2,
  },
});
