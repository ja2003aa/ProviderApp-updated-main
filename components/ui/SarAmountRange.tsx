import React from 'react';
import { View, Text, StyleSheet, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { formatNumber } from '../../lib/utils';
import { SAR_SYMBOL } from '../../lib/currency/sar';

type SarAmountRangeProps = {
  min: number;
  max: number;
  style?: StyleProp<TextStyle>;
  symbolStyle?: StyleProp<TextStyle>;
  rowStyle?: StyleProp<ViewStyle>;
  inline?: boolean;
};

export function SarAmountRange({
  min,
  max,
  style,
  symbolStyle,
  rowStyle,
  inline,
}: SarAmountRangeProps) {
  return (
    <View style={[styles.row, inline && styles.rowInline, rowStyle]}>
      <Text style={[styles.symbol, symbolStyle]}>{SAR_SYMBOL}</Text>
      <Text style={[styles.amount, style]}>
        {formatNumber(min)} - {formatNumber(max)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    alignSelf: 'stretch',
    direction: 'ltr',
    gap: 4,
  },
  amount: {
    writingDirection: 'ltr',
    textAlign: 'right',
  },
  symbol: {
    writingDirection: 'ltr',
  },
  rowInline: {
    alignSelf: 'auto',
  },
});
