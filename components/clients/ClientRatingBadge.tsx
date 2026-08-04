import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { DesignSystem } from '../../utils/designSystem';

const STAR_COLOR = '#f5b800';

type Props = {
  averageRating: number | null | undefined;
};

export function ClientRatingBadge({ averageRating }: Props) {
  const hasRating = averageRating != null && Number.isFinite(averageRating);

  return (
    <View style={styles.wrap}>
      {hasRating ? (
        <Text style={styles.ratingText}>
          <Text style={styles.star}>★ </Text>
          {averageRating.toFixed(1)}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: 20,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  ratingText: {
    fontSize: 14,
    lineHeight: 20,
    fontFamily: DesignSystem.typography.fontFamily.semiBold,
    color: DesignSystem.colors.textPrimary,
    textAlign: 'left',
    writingDirection: 'rtl',
    includeFontPadding: false,
  },
  star: {
    color: STAR_COLOR,
    fontSize: 13,
    lineHeight: 20,
    includeFontPadding: false,
  },
});
