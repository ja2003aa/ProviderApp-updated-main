import React, { useEffect, useRef } from 'react';
import { View, Animated, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignSystem } from '../../utils/designSystem';
import * as Haptics from 'expo-haptics';

interface AnimatedToggleProps {
  viewMode: 'calendar' | 'appointments';
  onSetCalendarMode: () => void;
  onSetAppointmentsMode: () => void;
}

export function AnimatedToggle({ viewMode, onSetCalendarMode, onSetAppointmentsMode }: AnimatedToggleProps) {
  const slideAnim = useRef(new Animated.Value(viewMode === 'calendar' ? 0 : 1)).current;
  const scaleAnim1 = useRef(new Animated.Value(1)).current;
  const scaleAnim2 = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: viewMode === 'calendar' ? 0 : 1,
      useNativeDriver: true,
      friction: 8,
      tension: 60,
    }).start();
  }, [viewMode]);

  const slideX = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 40], // 38 width + 2 gap
  });

  const handlePressIn = (scaleAnim: Animated.Value) => {
    Animated.spring(scaleAnim, {
      toValue: 0.85,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = (scaleAnim: Animated.Value) => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      friction: 4,
      tension: 100,
    }).start();
  };

  return (
    <View style={styles.modeToggle}>
      {/* Sliding Active Pill Background */}
      <Animated.View
        style={[
          styles.activeIndicator,
          { transform: [{ translateX: slideX }] }
        ]}
      />

      <Animated.View style={{ transform: [{ scale: scaleAnim1 }] }}>
        <Pressable
          style={styles.modeToggleSegment}
          onPressIn={() => handlePressIn(scaleAnim1)}
          onPressOut={() => handlePressOut(scaleAnim1)}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onSetCalendarMode();
          }}
        >
          <Ionicons
            name={viewMode === 'calendar' ? 'calendar' : 'calendar-outline'}
            size={17}
            color={viewMode === 'calendar' ? DesignSystem.colors.primary : DesignSystem.colors.calendarSecondary}
          />
        </Pressable>
      </Animated.View>

      <Animated.View style={{ transform: [{ scale: scaleAnim2 }] }}>
        <Pressable
          style={styles.modeToggleSegment}
          onPressIn={() => handlePressIn(scaleAnim2)}
          onPressOut={() => handlePressOut(scaleAnim2)}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onSetAppointmentsMode();
          }}
        >
          <Ionicons
            name={viewMode === 'appointments' ? 'list' : 'list-outline'}
            size={17}
            color={viewMode === 'appointments' ? DesignSystem.colors.primary : DesignSystem.colors.calendarSecondary}
          />
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  modeToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexShrink: 0,
    flexWrap: 'nowrap',
    backgroundColor: '#ffffff',
    height: 42,
    borderRadius: 21,
    padding: 3,
    gap: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    position: 'relative',
  },
  activeIndicator: {
    position: 'absolute',
    top: 3,
    left: 3,
    width: 38,
    height: 36,
    backgroundColor: 'rgba(152, 132, 180, 0.15)',
    borderRadius: 18,
    zIndex: 0,
  },
  modeToggleSegment: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 38,
    minHeight: 36,
    zIndex: 1,
  },
});
