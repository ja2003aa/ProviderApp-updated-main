import React from 'react';
import { Image, StyleProp, ImageStyle } from 'react-native';

type ChatMessageImageProps = {
  uri: string | null | undefined;
  style?: StyleProp<ImageStyle>;
};

export function ChatMessageImage({ uri, style }: ChatMessageImageProps) {
  if (!uri) return null;

  return (
    <Image
      source={{ uri: String(uri) }}
      style={style}
      resizeMode="cover"
    />
  );
}
