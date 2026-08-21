import React, { useEffect, useState } from 'react';
import { Image as RNImage, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import {
  computeCoverLayout,
  normalizePortfolioImage,
  type PortfolioImageInput,
} from '../../lib/portfolio/portfolioImage';

type Props = {
  image: PortfolioImageInput;
  style?: StyleProp<ViewStyle>;
  fallbackUri?: string | null;
};

/**
 * Renders a portfolio photo with cover + shared focus metadata
 * so profile and home card stay visually aligned.
 */
export function FocusedCoverImage({ image, style, fallbackUri }: Props) {
  const entry = normalizePortfolioImage(image) || (fallbackUri ? normalizePortfolioImage(fallbackUri) : null);
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const [natural, setNatural] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!entry?.url) {
      setNatural({ width: 0, height: 0 });
      return;
    }
    let cancelled = false;
    RNImage.getSize(
      entry.url,
      (w, h) => {
        if (!cancelled) setNatural({ width: w, height: h });
      },
      () => {
        if (!cancelled) setNatural({ width: 0, height: 0 });
      }
    );
    return () => {
      cancelled = true;
    };
  }, [entry?.url]);

  if (!entry?.url) {
    return <View style={[styles.clip, style]} />;
  }

  const layout =
    frame.width > 0 && frame.height > 0 && natural.width > 0 && natural.height > 0
      ? computeCoverLayout(natural.width, natural.height, frame.width, frame.height, entry)
      : null;

  return (
    <View
      style={[styles.clip, style]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (width > 0 && height > 0) {
          setFrame((prev) =>
            prev.width === width && prev.height === height ? prev : { width, height }
          );
        }
      }}
    >
      {layout ? (
        <RNImage
          source={{ uri: entry.url }}
          style={{
            position: 'absolute',
            width: layout.width,
            height: layout.height,
            transform: [{ translateX: layout.translateX }, { translateY: layout.translateY }],
          }}
          resizeMode="stretch"
        />
      ) : (
        <RNImage source={{ uri: entry.url }} style={StyleSheet.absoluteFillObject} resizeMode="cover" />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: 'hidden',
    backgroundColor: '#E5E5EA',
  },
});
