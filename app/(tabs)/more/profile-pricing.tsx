import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, Alert } from 'react-native';
import { AccountPageShell } from '../../../components/profile/AccountPageShell';
import { PaymentSettingsFields } from '../../../components/profile/PaymentSettingsFields';
import { accountPageStyles as styles } from '../../../components/profile/account-page-styles';
import { normalizeArabicDigits as normArDigits } from '../../../lib/arabicDigits';
import {
  buildPaymentProfileUpdates,
  hydratePaymentFormFromProfile,
  validatePaymentForm,
  type DepositMode,
  type PaymentType,
} from '../../../lib/provider/profilePaymentForm';
import { useProviderProfileSection } from '../../../hooks/useProviderProfileSection';
import { SAR_IN_PARENS } from '../../../lib/currency/sar';

const normalizeArabicDigits = normArDigits;

export default function ProfilePricingPage() {
  const { profile, loading, saving, save } = useProviderProfileSection();

  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [paymentType, setPaymentType] = useState<PaymentType>('payLater');
  const [paymentTypeOpen, setPaymentTypeOpen] = useState(false);
  const [depositMode, setDepositMode] = useState<DepositMode>('percent');
  const [depositPercent, setDepositPercent] = useState('');
  const [savedDepositPercent, setSavedDepositPercent] = useState('');
  const [savedDepositMode, setSavedDepositMode] = useState<DepositMode>('percent');
  const [depositFixedAmount, setDepositFixedAmount] = useState('');
  const [savedDepositFixedAmount, setSavedDepositFixedAmount] = useState('');
  const [depositPerServiceAmount, setDepositPerServiceAmount] = useState('');
  const [savedDepositPerServiceAmount, setSavedDepositPerServiceAmount] = useState('');

  useEffect(() => {
    if (!profile) return;
    setPriceMin(profile.priceRange?.min?.toString() || '');
    setPriceMax(profile.priceRange?.max?.toString() || '');
    const payment = hydratePaymentFormFromProfile(profile);
    setPaymentType(payment.paymentType);
    setDepositMode(payment.depositMode);
    setDepositPercent(payment.depositPercent);
    setDepositFixedAmount(payment.depositFixedAmount);
    setDepositPerServiceAmount(payment.depositPerServiceAmount);
    setSavedDepositPercent(payment.savedDepositPercent);
    setSavedDepositMode(payment.savedDepositMode);
    setSavedDepositFixedAmount(payment.savedDepositFixedAmount);
    setSavedDepositPerServiceAmount(payment.savedDepositPerServiceAmount);
  }, [profile]);

  const handleSave = async () => {
    const paymentError = validatePaymentForm({
      paymentType,
      depositMode,
      depositPercent,
      depositFixedAmount,
      depositPerServiceAmount,
      savedDepositPercent,
      savedDepositMode,
      savedDepositFixedAmount,
      savedDepositPerServiceAmount,
    });
    if (paymentError) {
      Alert.alert('تنبيه', paymentError);
      return;
    }

    await save({
      priceRange:
        priceMin || priceMax
          ? {
              min: priceMin ? parseInt(normalizeArabicDigits(priceMin), 10) : null,
              max: priceMax ? parseInt(normalizeArabicDigits(priceMax), 10) : null,
            }
          : undefined,
      ...buildPaymentProfileUpdates({
        paymentType,
        depositMode,
        depositPercent,
        depositFixedAmount,
        depositPerServiceAmount,
        savedDepositPercent,
        savedDepositMode,
        savedDepositFixedAmount,
        savedDepositPerServiceAmount,
      }),
    });
  };

  return (
    <AccountPageShell title="الأسعار والدفع" loading={loading} saving={saving} onSave={handleSave}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>نطاق الأسعار</Text>
        <View style={styles.row}>
          <View style={[styles.field, { flex: 1 }]}>
            <Text style={styles.label}>الحد الأدنى {SAR_IN_PARENS}</Text>
            <TextInput
              value={priceMin}
              onChangeText={(v) => setPriceMin(normalizeArabicDigits(v))}
              style={styles.input}
              placeholder="200"
              keyboardType="numeric"
              textAlign="right"
            />
          </View>
          <View style={[styles.field, { flex: 1 }]}>
            <Text style={styles.label}>الحد الأقصى {SAR_IN_PARENS}</Text>
            <TextInput
              value={priceMax}
              onChangeText={(v) => setPriceMax(normalizeArabicDigits(v))}
              style={styles.input}
              placeholder="500"
              keyboardType="numeric"
              textAlign="right"
            />
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>الإعدادات المالية</Text>
        <PaymentSettingsFields
          paymentType={paymentType}
          paymentTypeOpen={paymentTypeOpen}
          setPaymentTypeOpen={setPaymentTypeOpen}
          setPaymentType={setPaymentType}
          depositMode={depositMode}
          setDepositMode={setDepositMode}
          depositPercent={depositPercent}
          setDepositPercent={setDepositPercent}
          depositFixedAmount={depositFixedAmount}
          setDepositFixedAmount={setDepositFixedAmount}
          depositPerServiceAmount={depositPerServiceAmount}
          setDepositPerServiceAmount={setDepositPerServiceAmount}
          savedDepositPercent={savedDepositPercent}
          setSavedDepositPercent={setSavedDepositPercent}
          savedDepositMode={savedDepositMode}
          setSavedDepositMode={setSavedDepositMode}
          savedDepositFixedAmount={savedDepositFixedAmount}
          setSavedDepositFixedAmount={setSavedDepositFixedAmount}
          savedDepositPerServiceAmount={savedDepositPerServiceAmount}
          setSavedDepositPerServiceAmount={setSavedDepositPerServiceAmount}
          setPrepaymentOnly={() => {}}
        />
      </View>
    </AccountPageShell>
  );
}
