import React from 'react';
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import { PLATINUM_METALLIC } from '../../lib/logo/logoMetallic';

export type AuthMetallicVariant = 'hero' | 'title' | 'body' | 'muted' | 'button';

type Props = {
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
  variant?: AuthMetallicVariant;
  center?: boolean;
  compact?: boolean;
};

const VARIANT_STYLES: Record<AuthMetallicVariant, TextStyle> = {
  hero: {
    color: PLATINUM_METALLIC.highlight,
    textShadowColor: 'rgba(255, 255, 255, 0.28)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 1,
  },
  title: {
    color: PLATINUM_METALLIC.midBright,
    textShadowColor: 'rgba(255, 255, 255, 0.35)',
    textShadowOffset: { width: 0, height: -0.5 },
    textShadowRadius: 0,
  },
  body: {
    color: PLATINUM_METALLIC.soft,
  },
  muted: {
    color: PLATINUM_METALLIC.muted,
  },
  button: {
    color: PLATINUM_METALLIC.highlight,
  },
};

/** Metallic-toned text — no native modules, no duplicate layers. */
export function AuthMetallicText({
  children,
  style,
  variant = 'body',
  center = false,
  compact = false,
}: Props) {
  return (
    <Text
      style={[
        style,
        styles.base,
        VARIANT_STYLES[variant],
        center && styles.center,
        compact && styles.compact,
      ]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: {
    includeFontPadding: false,
  },
  center: {
    textAlign: 'center',
    alignSelf: 'center',
  },
  compact: {
    alignSelf: 'center',
  },
});
