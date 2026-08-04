import React from 'react';
import { Image, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { getPersonInitial, resolveAvatarColors } from '../../lib/avatar/personAvatar';

type Props = {
  name: string;
  imageUri?: string | null;
  seed?: string | null;
  colorIndex?: number | null;
  size?: number;
  style?: ViewStyle;
};

export function PersonAvatar({
  name,
  imageUri,
  seed,
  colorIndex,
  size = 40,
  style,
}: Props) {
  const colors = resolveAvatarColors({ colorIndex, seed: seed || name });
  const initial = getPersonInitial(name);
  const fontSize = Math.max(12, Math.round(size * 0.42));

  return (
    <View
      style={[
        styles.root,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.bg,
        },
        style,
      ]}
    >
      {imageUri ? (
        <Image source={{ uri: imageUri }} style={{ width: size, height: size, borderRadius: size / 2 }} />
      ) : (
        <Text style={[styles.initial, { color: colors.fg, fontSize, lineHeight: fontSize + 2 }]}>
          {initial}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  initial: {
    fontWeight: '700',
    includeFontPadding: false,
    textAlign: 'center',
  },
});
