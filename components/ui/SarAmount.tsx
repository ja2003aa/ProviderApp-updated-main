import React from 'react';
import { View, Text, StyleSheet, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { formatNumber } from '../../lib/utils';
import { SarSymbol } from './SarSymbol';

type SarAmountProps = {
  amount: number;
  style?: StyleProp<TextStyle>;
  symbolStyle?: StyleProp<TextStyle>;
  rowStyle?: StyleProp<ViewStyle>;
  /** When true, row only spans content width (inline with icons / labels). */
  /** `value`: price on the right edge (summary rows). `cluster`: natural 150 ⃁ reading. */
  variant?: 'value' | 'cluster';
  inline?: boolean;
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
  /** Printed before the currency cluster (e.g. minus sign). */
  prefix?: string;
  /** Printed after the amount (e.g. /شهر). */
  suffix?: string;
};

export function SarAmount({
  amount,
  style,
  symbolStyle,
  rowStyle,
  minimumFractionDigits,
  maximumFractionDigits,
  prefix,
  suffix,
  inline,
  variant = 'value',
}: SarAmountProps) {
  const nfOptions: Intl.NumberFormatOptions = {};
  if (minimumFractionDigits !== undefined) {
    nfOptions.minimumFractionDigits = minimumFractionDigits;
  }
  if (maximumFractionDigits !== undefined) {
    nfOptions.maximumFractionDigits = maximumFractionDigits;
  }

  const formatted =
    Object.keys(nfOptions).length > 0
      ? formatNumber(amount, nfOptions)
      : formatNumber(amount);

  const symbolTextStyle = [styles.symbol, symbolStyle, style];

  if (variant === 'cluster') {
    return (
      <View style={[styles.clusterRow, rowStyle]}>
        <Text style={[styles.amount, style]}>{formatted}</Text>
        <SarSymbol textStyle={symbolTextStyle} />
        {suffix ? <Text style={[styles.amount, style]}>{suffix}</Text> : null}
      </View>
    );
  }

  return (
    <View style={[styles.row, inline && styles.rowInline, rowStyle]}>
      {prefix ? <Text style={[styles.amount, style]}>{prefix}</Text> : null}
      <SarSymbol textStyle={symbolTextStyle} />
      <Text style={[styles.amount, style]}>{formatted}</Text>
      {suffix ? <Text style={[styles.amount, style]}>{suffix}</Text> : null}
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
  clusterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    direction: 'ltr',
    gap: 4,
  },
});
