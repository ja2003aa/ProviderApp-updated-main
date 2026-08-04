import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { normalizeArabicDigits } from '../../lib/arabicDigits';
import { DesignSystem } from '../../utils/designSystem';
import { Rtl } from '../../lib/setupRTL';

const DS = DesignSystem.colors;
const CHIP_IDLE_BORDER = '#e5e5ef';

interface Props {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  suffix?: string;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function NumberStepper({
  value,
  onChange,
  min = 1,
  max = 99,
  suffix,
}: Props) {
  const [text, setText] = useState(String(value));

  useEffect(() => {
    setText(String(value));
  }, [value]);

  const applyValue = (next: number) => {
    const clamped = clamp(next, min, max);
    onChange(clamped);
    setText(String(clamped));
  };

  const onTextChange = (raw: string) => {
    const normalized = normalizeArabicDigits(raw).replace(/[^\d]/g, '');
    setText(normalized);
    if (!normalized) return;
    const parsed = parseInt(normalized, 10);
    if (!Number.isNaN(parsed)) {
      onChange(clamp(parsed, min, max));
    }
  };

  const onBlur = () => {
    const normalized = normalizeArabicDigits(text).replace(/[^\d]/g, '');
    const parsed = parseInt(normalized, 10);
    if (!normalized || Number.isNaN(parsed)) {
      applyValue(min);
      return;
    }
    applyValue(parsed);
  };

  const atMin = value <= min;
  const atMax = value >= max;

  return (
    <View style={[styles.wrap, Rtl.rowLtr]}>
      <TouchableOpacity
        onPress={() => applyValue(value - 1)}
        style={[styles.btn, atMin && styles.btnDisabled]}
        disabled={atMin}
        accessibilityLabel="إنقاص"
      >
        <Ionicons name="remove" size={22} color={atMin ? '#ccc' : DS.textPrimary} />
      </TouchableOpacity>

      <View style={styles.inputWrap}>
        <TextInput
          value={text}
          onChangeText={onTextChange}
          onBlur={onBlur}
          keyboardType="number-pad"
          style={styles.input}
          textAlign="center"
          selectTextOnFocus
        />
        {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
      </View>

      <TouchableOpacity
        onPress={() => applyValue(value + 1)}
        style={[styles.btn, atMax && styles.btnDisabled]}
        disabled={atMax}
        accessibilityLabel="زيادة"
      >
        <Ionicons name="add" size={22} color={atMax ? '#ccc' : DS.textPrimary} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    alignSelf: 'stretch',
  },
  btn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: CHIP_IDLE_BORDER,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDisabled: {
    opacity: 0.45,
  },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: CHIP_IDLE_BORDER,
    borderRadius: 12,
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    minHeight: 44,
    gap: 6,
  },
  input: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
    color: DS.textPrimary,
    paddingVertical: 8,
    minWidth: 32,
  },
  suffix: {
    fontSize: 14,
    color: DS.textSecondary,
    ...Rtl.text,
  },
});
