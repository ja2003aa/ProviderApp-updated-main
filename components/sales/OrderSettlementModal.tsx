import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GlassModal } from '../ui/GlassModal';
import { SarAmount } from '../ui/SarAmount';
import { ClientNameWithAvatar } from '../clients/ClientNameWithAvatar';
import { DesignSystem } from '../../utils/designSystem';
import { ARTIST_STUDIO_LOCATION_TO_LABEL } from '../../lib/calendar/serviceLocation';
import type { Sale, SaleItem } from '../../lib/sales/types';
import { salesFirebaseApi as salesApi } from '../../lib/sales/firebase';
import {
  computeSettlementDirection,
  orderRangeItemsNeedingFinalPrice,
  roundMoney,
  settlementDirectionLabelAr,
} from '../../lib/sales/settlementHelpers';
import type { SettlementReasonCode } from '../../lib/sales/settlementReasons';
import {
  SETTLEMENT_DECREASE_REASONS,
  SETTLEMENT_INCREASE_REASONS,
} from '../../lib/sales/settlementReasons';
import {
  normalizeArabicDigits,
  sanitizeDecimalPriceInput,
} from '../../lib/arabicDigits';
import { Rtl } from '../../lib/setupRTL';

const ACCENT = DesignSystem.colors.primary;

/** نص عربي داخل Modal — نفس نمط StatusModal / EventDetailsModal تحت forceRTL */
const MODAL_TEXT = {
  textAlign: 'left' as const,
};

type Props = {
  visible: boolean;
  sale: Sale | null;
  onClose: () => void;
  onCompleted?: () => void;
};

export function OrderSettlementModal({ visible, sale, onClose, onCompleted }: Props) {
  const [rangePrices, setRangePrices] = useState<Record<string, string>>({});
  const [proposedOutstanding, setProposedOutstanding] = useState('');
  const [reasonCodes, setReasonCodes] = useState<SettlementReasonCode[]>([]);
  const [reasonDetails, setReasonDetails] = useState('');
  const [savingRange, setSavingRange] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const rangeItems = useMemo(
    () => (sale ? orderRangeItemsNeedingFinalPrice(sale) : []),
    [sale]
  );
  const needsRangeStep = rangeItems.length > 0;

  const currentOutstanding = sale?.outstandingTotal ?? 0;

  const parsedProposed = useMemo(() => {
    if (!visible || !sale) return NaN;
    return Number(normalizeArabicDigits(proposedOutstanding));
  }, [visible, sale, proposedOutstanding]);

  const direction = useMemo(() => {
    if (!Number.isFinite(parsedProposed)) return null;
    return computeSettlementDirection(currentOutstanding, parsedProposed);
  }, [parsedProposed, currentOutstanding]);

  const reasonOptions = useMemo(
    () =>
      direction === 'increase'
        ? SETTLEMENT_INCREASE_REASONS
        : direction === 'decrease'
          ? SETTLEMENT_DECREASE_REASONS
          : [],
    [direction]
  );

  useEffect(() => {
    if (!visible || !sale) return;
    setProposedOutstanding(String(roundMoney(currentOutstanding)));
    setReasonCodes([]);
    setReasonDetails('');
    const initial: Record<string, string> = {};
    rangeItems.forEach((item) => {
      const hint = item.finalPrice ?? item.unitPrice;
      initial[item.id] = hint > 0 ? String(hint) : '';
    });
    setRangePrices(initial);
  }, [visible, sale?.id, currentOutstanding, rangeItems]);

  useEffect(() => {
    setReasonCodes([]);
  }, [direction]);

  const toggleReasonCode = (code: SettlementReasonCode) => {
    setReasonCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const detailsPlaceholder = useMemo(() => {
    if (reasonCodes.length === 0) {
      return 'اكتبي تفاصيل التسوية (مطلوبة)';
    }
    if (reasonCodes.includes('client_count_change')) {
      return 'مثال: زاد عدد العميلات من 2 إلى 4';
    }
    if (reasonCodes.includes('added_service')) {
      return 'مثال: أُضيفت خدمة مكياج عروس';
    }
    if (reasonCodes.includes('cancelled_service')) {
      return 'مثال: أُلغيت خدمة التسريحة';
    }
    if (reasonCodes.includes('delivery_fee_increase')) {
      return 'مثال: زاد سعر التوصيل بسبب تغيير المنطقة';
    }
    if (reasonCodes.includes('delivery_fee_cancel')) {
      return `مثال: أُلغي التوصيل — العميلة ستأتي ${ARTIST_STUDIO_LOCATION_TO_LABEL}`;
    }
    if (reasonCodes.includes('discount')) {
      return 'مثال: تخفيض متفق عليه مع العميلة';
    }
    return 'اكتبي تفاصيل التسوية (مطلوبة)';
  }, [reasonCodes]);

  if (!visible || !sale) {
    return null;
  }

  const handleSaveRangePrices = async () => {
    const entries = rangeItems.map((item) => ({
      lineId: item.id,
      bookingId: item.bookingId,
      finalPrice: Number(normalizeArabicDigits(rangePrices[item.id] ?? '')),
    }));

    for (const entry of entries) {
      if (!Number.isFinite(entry.finalPrice) || entry.finalPrice <= 0) {
        Alert.alert('سعر غير صالح', 'أدخلي السعر النهائي لكل خدمة بنطاق سعر');
        return;
      }
    }

    setSavingRange(true);
    try {
      await salesApi.saveOrderRangeFinalPrices(sale.id, entries);
      Alert.alert('تم', 'تم حفظ الأسعار النهائية');
      onCompleted?.();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      Alert.alert('تعذر الحفظ', msg);
    } finally {
      setSavingRange(false);
    }
  };

  const handleSubmitSettlement = async () => {
    if (!Number.isFinite(parsedProposed) || parsedProposed < 0) {
      Alert.alert('قيمة غير صالحة', 'أدخلي المتبقي الجديد بشكل صحيح');
      return;
    }

    if ((direction === 'increase' || direction === 'decrease') && reasonCodes.length === 0) {
      Alert.alert('السبب مطلوب', 'اختاري سبباً واحداً على الأقل للتسوية');
      return;
    }

    if (!reasonDetails.trim()) {
      Alert.alert('التفاصيل مطلوبة', 'أدخلي تفاصيل التسوية');
      return;
    }

    setSubmitting(true);
    try {
      const result = await salesApi.submitOrderSettlement(sale.id, {
        proposedOutstanding: roundMoney(parsedProposed),
        reasonCodes,
        reasonDetails: reasonDetails.trim(),
      });

      if (result.direction === 'increase') {
        Alert.alert(
          'بانتظار العميلة',
          'تم إرسال طلب تعديل المبلغ للعميلة. سيُطبَّق بعد موافقتها.'
        );
      } else {
        Alert.alert('تمت تسوية المبلغ', 'تم تحديث الفاتورة عند العميلة.');
      }
      onCompleted?.();
      onClose();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      Alert.alert('تعذر تسوية المبلغ', msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GlassModal visible={visible} onClose={onClose} style={styles.modal} contentPadding={16}>
      <View style={styles.modalContent}>
      <View style={styles.header}>
        <Text style={styles.title}>تسوية المبلغ</Text>
        <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={8}>
          <Ionicons name="close" size={20} color={DesignSystem.colors.textSecondary} />
        </TouchableOpacity>
      </View>

      <ClientNameWithAvatar
        name={sale.clientName}
        userId={sale.clientId}
        imageUri={sale.clientAvatarUrl}
        colorIndex={sale.clientAvatarColorIndex}
        size={36}
        textStyle={styles.clientName}
        fallbackName="عميلة"
      />

      {sale.settlementProposal?.status === 'pending_customer' ? (
        <View style={styles.noticeBox}>
          <Ionicons name="time-outline" size={18} color="#B26A00" />
          <View style={styles.noticeTextRow}>
            <Text style={styles.noticeText}>طلب تعديل مبلغ بانتظار موافقة العميلة — متبقٍ مقترح:</Text>
            <SarAmount
              amount={sale.settlementProposal.proposedOutstanding}
              style={styles.noticeText}
              inline
            />
          </View>
        </View>
      ) : null}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {needsRangeStep ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>السعر النهائي (نطاق سعري)</Text>
            <Text style={styles.sectionHint}>
              يجب تثبيت السعر النهائي قبل إجراء التسوية.
            </Text>
            {rangeItems.map((item) => (
              <RangePriceRow
                key={item.id}
                item={item}
                value={rangePrices[item.id] ?? ''}
                onChange={(text) =>
                  setRangePrices((prev) => ({
                    ...prev,
                    [item.id]: sanitizeDecimalPriceInput(text),
                  }))
                }
              />
            ))}
            <TouchableOpacity
              style={[styles.primaryBtn, savingRange && styles.btnDisabled]}
              onPress={handleSaveRangePrices}
              disabled={savingRange}
            >
              {savingRange ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryBtnText}>حفظ الأسعار النهائية</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={[styles.section, needsRangeStep ? { opacity: 0.55 } : undefined]}>
          <Text style={styles.sectionTitle}>المتبقي المطلوب من العميلة</Text>
          {needsRangeStep ? (
            <Text style={styles.sectionHint}>احفظي الأسعار النهائية أولاً لتفعيل التسوية.</Text>
          ) : null}

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>المتبقي الحالي</Text>
            <SarAmount amount={currentOutstanding} style={styles.summaryValue} />
          </View>

          <Text style={styles.inputLabel}>المتبقي الجديد</Text>
          <TextInput
            style={[styles.input, needsRangeStep && styles.inputDisabled]}
            value={proposedOutstanding}
            onChangeText={(text) => setProposedOutstanding(sanitizeDecimalPriceInput(text))}
            keyboardType="decimal-pad"
            placeholder="0"
            editable={!needsRangeStep}
            placeholderTextColor={DesignSystem.colors.textTertiary}
            textAlign="left"
          />

          {direction ? (
            <View style={styles.directionChip}>
              <Text style={styles.directionChipText}>{settlementDirectionLabelAr(direction)}</Text>
            </View>
          ) : null}

          {reasonOptions.length > 0 ? (
            <View style={styles.reasonSection}>
              <Text style={styles.inputLabel}>
                {direction === 'increase' ? 'أسباب الزيادة' : 'أسباب النقصان'} * (يمكن اختيار أكثر من واحد)
              </Text>
              <View style={styles.reasonOptions}>
                {reasonOptions.map((option) => {
                  const selected = reasonCodes.includes(option.code);
                  return (
                    <TouchableOpacity
                      key={option.code}
                      style={[styles.reasonChip, selected && styles.reasonChipSelected]}
                      onPress={() => toggleReasonCode(option.code)}
                      disabled={needsRangeStep}
                      activeOpacity={0.75}
                    >
                      <Text
                        style={[styles.reasonChipText, selected && styles.reasonChipTextSelected]}
                      >
                        {option.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : direction === 'unchanged' ? (
            <Text style={styles.sectionHint}>المتبقي لم يتغيّر — يكفي إدخال التفاصيل أدناه.</Text>
          ) : null}

          <View style={[styles.detailsLabelRow, Rtl.rowLtr]}>
            <Text style={[styles.inputLabel, styles.detailsLabel]}>تفاصيل التسوية *</Text>
          </View>
          <TextInput
            style={[styles.input, styles.reasonInput, needsRangeStep && styles.inputDisabled]}
            value={reasonDetails}
            onChangeText={setReasonDetails}
            placeholder={detailsPlaceholder}
            editable={!needsRangeStep}
            placeholderTextColor={DesignSystem.colors.textTertiary}
            multiline
            textAlign="right"
          />

          {direction === 'increase' ? (
            <Text style={styles.warningHint}>
              الزيادة تحتاج موافقة العميلة قبل تطبيقها على الفاتورة.
            </Text>
          ) : direction === 'decrease' ? (
            <Text style={styles.infoHint}>النقصان يُطبَّق مباشرة عند العميلة.</Text>
          ) : null}

          <TouchableOpacity
            style={[
              styles.primaryBtn,
              (needsRangeStep || submitting) && styles.btnDisabled,
            ]}
            onPress={handleSubmitSettlement}
            disabled={needsRangeStep || submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryBtnText}>تطبيق تسوية المبلغ</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
      </View>
    </GlassModal>
  );
}

function RangePriceRow({
  item,
  value,
  onChange,
}: {
  item: SaleItem;
  value: string;
  onChange: (text: string) => void;
}) {
  return (
    <View style={styles.rangeRow}>
      <Text style={styles.rangeName}>{item.name}</Text>
      <TextInput
        style={styles.rangeInput}
        value={value}
        onChangeText={onChange}
        keyboardType="decimal-pad"
        placeholder="السعر النهائي"
        placeholderTextColor={DesignSystem.colors.textTertiary}
        textAlign="left"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  modalContent: {
    width: '100%',
    alignSelf: 'stretch',
  },
  modal: {
    width: '92%',
    maxWidth: 400,
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  title: {
    fontFamily: DesignSystem.typography.fontFamily.bold,
    fontSize: 17,
    color: DesignSystem.colors.textPrimary,
    flex: 1,
    ...MODAL_TEXT,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clientName: {
    fontFamily: DesignSystem.typography.fontFamily.semiBold,
    fontSize: 14,
    color: DesignSystem.colors.textSecondary,
    ...MODAL_TEXT,
    marginBottom: 12,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFF8E6',
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
  },
  noticeText: {
    flex: 1,
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: 12,
    color: '#7A5200',
    ...MODAL_TEXT,
    lineHeight: 18,
  },
  noticeTextRow: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  scroll: {
    flexShrink: 1,
  },
  scrollContent: {
    paddingBottom: 8,
    gap: 14,
    alignItems: 'stretch',
  },
  section: {
    gap: 8,
    width: '100%',
    alignItems: 'stretch',
  },
  sectionTitle: {
    fontFamily: DesignSystem.typography.fontFamily.bold,
    fontSize: 15,
    color: DesignSystem.colors.textPrimary,
    ...MODAL_TEXT,
  },
  sectionHint: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: 12,
    color: DesignSystem.colors.textSecondary,
    ...MODAL_TEXT,
    lineHeight: 18,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.04)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  summaryLabel: {
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: 13,
    color: DesignSystem.colors.textSecondary,
    ...MODAL_TEXT,
  },
  summaryValue: {
    fontFamily: DesignSystem.typography.fontFamily.bold,
    fontSize: 15,
    color: ACCENT,
    ...MODAL_TEXT,
  },
  inputLabel: {
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: 13,
    color: DesignSystem.colors.textPrimary,
    ...MODAL_TEXT,
    marginTop: 4,
  },
  detailsLabelRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    width: '100%',
    marginTop: 4,
  },
  detailsLabel: {
    marginTop: 0,
  },
  input: {
    borderWidth: 1,
    borderColor: 'rgba(152,132,180,0.25)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: 15,
    color: DesignSystem.colors.textPrimary,
    backgroundColor: '#fff',
    ...MODAL_TEXT,
  },
  inputDisabled: {
    backgroundColor: '#f5f5f7',
  },
  reasonInput: {
    minHeight: 72,
    textAlignVertical: 'top',
    direction: 'ltr',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  directionChip: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(0, 0, 0, 0.06)',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  directionChipText: {
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: 12,
    color: ACCENT,
    ...MODAL_TEXT,
  },
  reasonSection: {
    marginTop: 4,
    gap: 8,
    width: '100%',
    alignItems: 'stretch',
  },
  reasonOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'flex-start',
  },
  reasonChip: {
    borderWidth: 1,
    borderColor: 'rgba(152,132,180,0.35)',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#fff',
  },
  reasonChipSelected: {
    borderColor: ACCENT,
    backgroundColor: 'rgba(0, 0, 0, 0.06)',
  },
  reasonChipText: {
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: 13,
    color: DesignSystem.colors.textPrimary,
    ...MODAL_TEXT,
  },
  reasonChipTextSelected: {
    color: ACCENT,
    fontFamily: DesignSystem.typography.fontFamily.bold,
    ...MODAL_TEXT,
  },
  warningHint: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: 12,
    color: '#B26A00',
    ...MODAL_TEXT,
    lineHeight: 18,
  },
  infoHint: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: 12,
    color: DesignSystem.colors.textSecondary,
    ...MODAL_TEXT,
    lineHeight: 18,
  },
  primaryBtn: {
    marginTop: 8,
    backgroundColor: ACCENT,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
    width: '100%',
  },
  btnDisabled: {
    opacity: 0.55,
  },
  primaryBtnText: {
    fontFamily: DesignSystem.typography.fontFamily.bold,
    fontSize: 15,
    color: '#fff',
    textAlign: 'center',
  },
  rangeRow: {
    gap: 6,
    marginBottom: 4,
    width: '100%',
    alignItems: 'stretch',
  },
  rangeName: {
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: 13,
    color: DesignSystem.colors.textPrimary,
    ...MODAL_TEXT,
  },
  rangeInput: {
    borderWidth: 1,
    borderColor: 'rgba(152,132,180,0.25)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: 15,
    color: DesignSystem.colors.textPrimary,
    backgroundColor: '#fff',
    ...MODAL_TEXT,
  },
});
