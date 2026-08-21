import React, { useId } from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { DesignSystem } from '../../utils/designSystem';
import { LOGO_PETAL_PATHS, LOGO_STROKE_WIDTH } from '../../lib/logo/logoPaths';
import {
  getGlossHighlightStops,
  getMetallicShadowColor,
  getMetallicStrokeStops,
  type LogoFinish,
} from '../../lib/logo/logoMetallic';

interface LogoProps {
  size?: number;
  color?: string;
  showText?: boolean;
  style?: ViewStyle;
  /** `glossy` = metallic with a soft highlight; `matte` = softer metallic; `flat` = solid stroke */
  finish?: LogoFinish;
}

const pathProps = {
  fill: 'none' as const,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export function Logo({
  size = 32,
  color,
  showText = false,
  style,
  finish = 'glossy',
}: LogoProps) {
  const logoColor = color || DesignSystem.colors.primary;
  const uid = useId().replace(/:/g, '');
  const metalId = `logo-metal-${uid}`;
  const glossId = `logo-gloss-${uid}`;
  const useMetallic = finish !== 'flat';
  const strokeStops = useMetallic
    ? getMetallicStrokeStops(logoColor, finish === 'matte' ? 'matte' : 'glossy')
    : [];
  const glossStops = finish === 'glossy' ? getGlossHighlightStops() : [];
  const shadowColor = useMetallic ? getMetallicShadowColor(logoColor) : undefined;

  return (
    <View style={[styles.container, style]}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {useMetallic ? (
          <Defs>
            <LinearGradient id={metalId} x1="8%" y1="6%" x2="92%" y2="94%">
              {strokeStops.map((stop) => (
                <Stop
                  key={`${stop.offset}-${stop.color}`}
                  offset={stop.offset}
                  stopColor={stop.color}
                  stopOpacity={stop.opacity ?? 1}
                />
              ))}
            </LinearGradient>
            {finish === 'glossy' ? (
              <LinearGradient id={glossId} x1="18%" y1="0%" x2="72%" y2="58%">
                {glossStops.map((stop) => (
                  <Stop
                    key={`gloss-${stop.offset}`}
                    offset={stop.offset}
                    stopColor={stop.color}
                    stopOpacity={stop.opacity ?? 1}
                  />
                ))}
              </LinearGradient>
            ) : null}
          </Defs>
        ) : null}

        {useMetallic
          ? LOGO_PETAL_PATHS.map((d, index) => (
              <Path
                key={`shadow-${index}`}
                d={d}
                {...pathProps}
                stroke={shadowColor}
                strokeWidth={LOGO_STROKE_WIDTH + 0.6}
                opacity={0.35}
                transform="translate(0.35 0.55)"
              />
            ))
          : null}

        {LOGO_PETAL_PATHS.map((d, index) => (
          <Path
            key={`main-${index}`}
            d={d}
            {...pathProps}
            stroke={useMetallic ? `url(#${metalId})` : logoColor}
            strokeWidth={LOGO_STROKE_WIDTH}
          />
        ))}

        {finish === 'glossy'
          ? LOGO_PETAL_PATHS.map((d, index) => (
              <Path
                key={`gloss-${index}`}
                d={d}
                {...pathProps}
                stroke={`url(#${glossId})`}
                strokeWidth={LOGO_STROKE_WIDTH * 0.55}
                opacity={0.85}
              />
            ))
          : null}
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
