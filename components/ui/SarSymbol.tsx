import React from 'react';
import {
  Image,
  StyleSheet,
  type ImageStyle,
  type StyleProp,
  type TextStyle,
} from 'react-native';

const RIYAL_ICON = require('../../assets/icons/SaudiRiyal.png');

type SarSymbolProps = {
  size?: number;
  color?: string;
  style?: StyleProp<ImageStyle>;
  /** Derive size/tint from a sibling Text style when provided. */
  textStyle?: StyleProp<TextStyle>;
};

function resolveFromTextStyle(textStyle?: StyleProp<TextStyle>) {
  const flat = StyleSheet.flatten(textStyle);
  const fontSize = typeof flat?.fontSize === 'number' ? flat.fontSize : 14;
  const tintColor = typeof flat?.color === 'string' ? flat.color : '#1C1C1E';

  return {
    size: Math.max(10, Math.round(fontSize * 0.85)),
    color: tintColor,
  };
}

/** Saudi Riyal mark as a tinted image (Noto Arabic fonts lack the U+20C1 glyph). */
export function SarSymbol({ size, color, style, textStyle }: SarSymbolProps) {
  const resolved = resolveFromTextStyle(textStyle);
  const iconSize = size ?? resolved.size;
  const tintColor = color ?? resolved.color;

  return (
    <Image
      source={RIYAL_ICON}
      style={[{ width: iconSize, height: iconSize, tintColor }, style]}
      resizeMode="contain"
      accessibilityLabel="ريال سعودي"
    />
  );
}
