import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { DesignSystem } from '../../utils/designSystem';

interface LogoProps {
  size?: number;
  color?: string;
  showText?: boolean;
  style?: ViewStyle;
}

export function Logo({ size = 32, color, showText = false, style }: LogoProps) {
  const logoColor = color || DesignSystem.colors.primary;
  const strokeWidth = size / 20; // Proportional stroke width

  return (
    <View style={[styles.container, style]}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {/* Four-petal flower symbol */}
        <Path
          d="M 50 50 
          C 50 35, 35 25, 25 30
          C 15 35, 20 50, 25 60
          C 30 70, 45 70, 50 50 Z"
          fill="none"
          stroke={logoColor}
          strokeWidth={strokeWidth * 3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M 50 50 
          C 65 50, 75 35, 70 25
          C 65 15, 50 20, 40 25
          C 30 30, 35 45, 50 50 Z"
          fill="none"
          stroke={logoColor}
          strokeWidth={strokeWidth * 3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M 50 50 
          C 50 65, 65 75, 75 70
          C 85 65, 80 50, 75 40
          C 70 30, 55 30, 50 50 Z"
          fill="none"
          stroke={logoColor}
          strokeWidth={strokeWidth * 3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M 50 50 
          C 35 50, 25 65, 30 75
          C 35 85, 50 80, 60 75
          C 70 70, 65 55, 50 50 Z"
          fill="none"
          stroke={logoColor}
          strokeWidth={strokeWidth * 3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});


