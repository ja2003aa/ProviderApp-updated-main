import React from 'react';
import { View, Text, TextInput, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { normalizeArabicDigits as normArDigits } from '../../lib/arabicDigits';
import type { DepositMode, PaymentType } from '../../lib/provider/profilePaymentForm';
import { accountPageStyles as styles } from './account-page-styles';
import { SAR_IN_PARENS } from '../../lib/currency/sar';

const normalizeArabicDigits = normArDigits;

type Props = {
  paymentType: PaymentType;
  paymentTypeOpen: boolean;
  setPaymentTypeOpen: (open: boolean) => void;
  setPaymentType: (type: PaymentType) => void;
  depositMode: DepositMode;
  setDepositMode: (mode: DepositMode) => void;
  depositPercent: string;
  setDepositPercent: (v: string) => void;
  depositFixedAmount: string;
  setDepositFixedAmount: (v: string) => void;
  depositPerServiceAmount: string;
  setDepositPerServiceAmount: (v: string) => void;
  savedDepositPercent: string;
  setSavedDepositPercent: (v: string) => void;
  savedDepositMode: DepositMode;
  setSavedDepositMode: (m: DepositMode) => void;
  savedDepositFixedAmount: string;
  setSavedDepositFixedAmount: (v: string) => void;
  savedDepositPerServiceAmount: string;
  setSavedDepositPerServiceAmount: (v: string) => void;
  setPrepaymentOnly: (v: boolean) => void;
};

export function PaymentSettingsFields({
  paymentType,
  paymentTypeOpen,
  setPaymentTypeOpen,
  setPaymentType,
  depositMode,
  setDepositMode,
  depositPercent,
  setDepositPercent,
  depositFixedAmount,
  setDepositFixedAmount,
  depositPerServiceAmount,
  setDepositPerServiceAmount,
  savedDepositPercent,
  setSavedDepositPercent,
  savedDepositMode,
  setSavedDepositMode,
  savedDepositFixedAmount,
  setSavedDepositFixedAmount,
  savedDepositPerServiceAmount,
  setSavedDepositPerServiceAmount,
  setPrepaymentOnly,
}: Props) {
  return (
    <>
      <View style={styles.field}>
        <Text style={styles.label}>نوع الدفع</Text>
        <TouchableOpacity
          style={styles.dropdownButton}
          onPress={() => setPaymentTypeOpen(!paymentTypeOpen)}
          activeOpacity={0.8}
        >
          <Text style={styles.dropdownValue}>
            {paymentType === 'prepayment'
              ? 'دفع مسبق كامل'
              : paymentType === 'deposit'
                ? 'عربون'
                : 'دفع لاحق'}
          </Text>
          <Ionicons name="chevron-down" size={18} color="#666" />
        </TouchableOpacity>
        {paymentTypeOpen && (
          <View style={styles.inlineDropdown}>
            {(
              [
                { value: 'prepayment' as const, label: 'دفع مسبق كامل' },
                { value: 'deposit' as const, label: 'عربون' },
                { value: 'payLater' as const, label: 'دفع لاحق' },
              ] as const
            ).map((opt, index) => {
              const isSelected = paymentType === opt.value;
              return (
                <View key={opt.value}>
                  <TouchableOpacity
                    style={styles.dropdownOption}
                    onPress={() => {
                      setPaymentType(opt.value);
                      if (opt.value === 'prepayment') {
                        setPrepaymentOnly(true);
                        setSavedDepositPercent(depositPercent);
                        setSavedDepositMode(depositMode);
                        setSavedDepositFixedAmount(depositFixedAmount);
                        setSavedDepositPerServiceAmount(depositPerServiceAmount);
                        setDepositPercent('');
                        setDepositFixedAmount('');
                        setDepositPerServiceAmount('');
                      } else if (opt.value === 'deposit') {
                        setPrepaymentOnly(false);
                        setDepositPercent(savedDepositPercent || '');
                        setDepositMode(savedDepositMode);
                        setDepositFixedAmount(savedDepositFixedAmount || '');
                        setDepositPerServiceAmount(savedDepositPerServiceAmount || '');
                      } else {
                        setPrepaymentOnly(false);
                        setSavedDepositPercent(depositPercent);
                        setSavedDepositMode(depositMode);
                        setSavedDepositFixedAmount(depositFixedAmount);
                        setSavedDepositPerServiceAmount(depositPerServiceAmount);
                        setDepositPercent('');
                        setDepositFixedAmount('');
                        setDepositPerServiceAmount('');
                      }
                      setPaymentTypeOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.dropdownOptionText,
                        isSelected && styles.dropdownOptionTextSelected,
                      ]}
                    >
                      {opt.label}
                    </Text>
                    <View style={[styles.radioCircle, isSelected && styles.radioCircleSelected]}>
                      {isSelected ? <Ionicons name="checkmark" size={14} color="#fff" /> : null}
                    </View>
                  </TouchableOpacity>
                  {index < 2 ? <View style={styles.dropdownDivider} /> : null}
                </View>
              );
            })}
          </View>
        )}
        <Text style={styles.hint}>
          {paymentType === 'prepayment'
            ? 'يتطلب دفع كامل مسبق قبل الحجز'
            : paymentType === 'deposit'
              ? 'اختاري طريقة حساب العربون: نسبة، مبلغ ثابت للطلب، أو مبلغ لكل خدمة'
              : 'الدفع يتم بعد تقديم الخدمة'}
        </Text>
      </View>

      {paymentType === 'deposit' && (
        <>
          <View style={styles.field}>
            <Text style={styles.label}>طريقة العربون</Text>
            <View style={styles.depositModeRow}>
              {(
                [
                  { key: 'percent' as const, label: 'نسبة من الإجمالي' },
                  { key: 'fixed_order' as const, label: 'مبلغ ثابت للطلب' },
                  { key: 'per_service' as const, label: 'مبلغ لكل خدمة' },
                ] as const
              ).map((opt) => {
                const selected = depositMode === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[styles.depositModeChip, selected && styles.depositModeChipSelected]}
                    onPress={() => setDepositMode(opt.key)}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.depositModeChipText,
                        selected && styles.depositModeChipTextSelected,
                      ]}
                      numberOfLines={2}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {depositMode === 'percent' && (
            <View style={styles.field}>
              <Text style={styles.label}>نسبة العربون (%)</Text>
              <TextInput
                value={depositPercent}
                onChangeText={(v) => setDepositPercent(normalizeArabicDigits(v))}
                placeholder="0"
                keyboardType="decimal-pad"
                style={styles.input}
                textAlign="right"
              />
              <Text style={styles.hint}>من 0 إلى 100 (مثال: 30 = 30% من إجمالي الطلب)</Text>
            </View>
          )}

          {depositMode === 'fixed_order' && (
            <View style={styles.field}>
              <Text style={styles.label}>مبلغ العربون للطلب كاملاً {SAR_IN_PARENS}</Text>
              <TextInput
                value={depositFixedAmount}
                onChangeText={(v) => setDepositFixedAmount(normalizeArabicDigits(v))}
                placeholder="50"
                keyboardType="decimal-pad"
                style={styles.input}
                textAlign="right"
              />
              <Text style={styles.hint}>نفس المبلغ مهما كان عدد الخدمات في الطلب</Text>
            </View>
          )}

          {depositMode === 'per_service' && (
            <View style={styles.field}>
              <Text style={styles.label}>مبلغ العربون لكل خدمة {SAR_IN_PARENS}</Text>
              <TextInput
                value={depositPerServiceAmount}
                onChangeText={(v) => setDepositPerServiceAmount(normalizeArabicDigits(v))}
                placeholder="25"
                keyboardType="decimal-pad"
                style={styles.input}
                textAlign="right"
              />
              <Text style={styles.hint}>يُضرب بعدد بنود الخدمات في الطلب</Text>
            </View>
          )}
        </>
      )}
    </>
  );
}
