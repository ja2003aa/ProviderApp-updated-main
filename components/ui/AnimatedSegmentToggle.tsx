import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Animated,
  Pressable,
  StyleSheet,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { DesignSystem } from '../../utils/designSystem';
import * as Haptics from 'expo-haptics';

const TOGGLE_PADDING = 3;
const TOGGLE_GAP = 2;
const ACTIVE_BG = 'rgba(152, 132, 180, 0.15)';

export type SegmentOption<T extends string> = {
  value: T;
  label: string;
};

interface AnimatedSegmentToggleProps<T extends string> {
  value: string;
  options: SegmentOption<T>[];
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
}

export function AnimatedSegmentToggle<T extends string>({
  value,
  options,
  onChange,
  style,
}: AnimatedSegmentToggleProps<T>) {
  const activeIndex = options.findIndex((option) => option.value === value);
  const slideAnim = useRef(new Animated.Value(Math.max(activeIndex, 0))).current;
  const [segmentWidth, setSegmentWidth] = useState(0);
  const scaleAnims = useRef(options.map(() => new Animated.Value(1))).current;

  useEffect(() => {
    if (activeIndex < 0) return;
    Animated.spring(slideAnim, {
      toValue: activeIndex,
      useNativeDriver: true,
      friction: 8,
      tension: 60,
    }).start();
  }, [activeIndex, slideAnim]);

  const slideX =
    segmentWidth > 0
      ? slideAnim.interpolate({
          inputRange: options.map((_, index) => index),
          outputRange: options.map((_, index) => index * (segmentWidth + TOGGLE_GAP)),
        })
      : 0;

  const handleContainerLayout = (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    const innerWidth = width - TOGGLE_PADDING * 2 - TOGGLE_GAP * (options.length - 1);
    setSegmentWidth(innerWidth / options.length);
  };

  const handlePressIn = (index: number) => {
    Animated.spring(scaleAnims[index], {
      toValue: 0.96,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = (index: number) => {
    Animated.spring(scaleAnims[index], {
      toValue: 1,
      useNativeDriver: true,
      friction: 4,
      tension: 100,
    }).start();
  };

  return (
    <View style={[styles.container, style]} onLayout={handleContainerLayout}>
      {activeIndex >= 0 && segmentWidth > 0 ? (
        <Animated.View
          style={[
            styles.activeIndicator,
            {
              width: segmentWidth,
              opacity: activeIndex >= 0 ? 1 : 0,
              transform: [{ translateX: slideX }],
            },
          ]}
        />
      ) : null}

      {options.map((option, index) => {
        const isActive = option.value === value;
        return (
          <Animated.View
            key={option.value}
            style={[styles.segmentWrap, { transform: [{ scale: scaleAnims[index] }] }]}
          >
            <Pressable
              style={styles.segment}
              onPressIn={() => handlePressIn(index)}
              onPressOut={() => handlePressOut(index)}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onChange(option.value);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
            >
              <Text style={[styles.segmentText, isActive && styles.segmentTextActive]}>
                {option.label}
              </Text>
            </Pressable>
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    flex: 1,
    backgroundColor: '#ffffff',
    minHeight: 42,
    borderRadius: 21,
    padding: TOGGLE_PADDING,
    gap: TOGGLE_GAP,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    position: 'relative',
  },
  activeIndicator: {
    position: 'absolute',
    top: TOGGLE_PADDING,
    left: TOGGLE_PADDING,
    height: 36,
    backgroundColor: ACTIVE_BG,
    borderRadius: 18,
    zIndex: 0,
  },
  segmentWrap: {
    flex: 1,
    zIndex: 1,
  },
  segment: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 36,
    paddingHorizontal: 4,
  },
  segmentText: {
    fontFamily: 'NotoNaskhArabic_500Medium',
    fontSize: 14,
    color: DesignSystem.colors.calendarSecondary,
    textAlign: 'center',
  },
  segmentTextActive: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    color: DesignSystem.colors.primary,
  },
});
