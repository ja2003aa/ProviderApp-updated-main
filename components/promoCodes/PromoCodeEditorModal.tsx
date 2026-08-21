import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DesignSystem } from '../../utils/designSystem';
import { formatGregorianDateYmd } from '../../lib/chat/saudiTime';
import {
  generatePromoCodeSuggestion,
  isValidPromoCodeFormat,
  normalizePromoCodeInput,
  type PromoCodeEditorPayload,
  type StylistPromoCode,
} from '../../lib/promoCodes/stylistPromoCodeModel';

const BRAND = DesignSystem.colors.primary;
const TEXT_RTL = {
  textAlign: 'right' as const,
  writingDirection: 'rtl' as const,
};
const CARD_ROW_LTR = { direction: 'ltr' as const };

function FieldLabel({ children }: { children: string }) {
  return (
    <View style={styles.fieldLabelWrap}>
      <Text style={styles.fieldLabel}>{children}</Text>
    </View>
  );
}

type FormState = {
  code: string;
  label: string;
  discountType: 'percent' | 'amount';
  value: string;
  isActive: boolean;
  minOrderTotal: string;
  maxUsesPerUser: string;
  maxTotalUses: string;
  hasStartDate: boolean;
  hasEndDate: boolean;
  startAt: Date;
  endAt: Date;
};

const EMPTY_FORM: FormState = {
  code: '',
  label: '',
  discountType: 'percent',
  value: '',
  isActive: true,
  minOrderTotal: '',
  maxUsesPerUser: '',
  maxTotalUses: '',
  hasStartDate: false,
  hasEndDate: false,
  startAt: new Date(),
  endAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
};

function toDateValue(value: unknown): Date | null {
  if (!value) return null;
  if (typeof (value as { toDate?: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate();
  }
  if (value instanceof Date) return value;
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function toFormState(promo?: Partial<StylistPromoCode> | null): FormState {
  if (!promo) {
    return { ...EMPTY_FORM };
  }

  const startAt = toDateValue(promo.startAt);
  const endAt = toDateValue(promo.endAt);

  return {
    code: promo.code || '',
    label: promo.label || '',
    discountType: promo.discountType === 'amount' ? 'amount' : 'percent',
    value: String(promo.value ?? ''),
    isActive: promo.isActive !== false,
    minOrderTotal: promo.minOrderTotal != null ? String(promo.minOrderTotal) : '',
    maxUsesPerUser: promo.maxUsesPerUser != null ? String(promo.maxUsesPerUser) : '',
    maxTotalUses: promo.maxTotalUses != null ? String(promo.maxTotalUses) : '',
    hasStartDate: Boolean(startAt),
    hasEndDate: Boolean(endAt),
    startAt: startAt || new Date(),
    endAt: endAt || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  };
}

type DateFieldProps = {
  label: string;
  enabled: boolean;
  value: Date;
  onToggle: (enabled: boolean) => void;
  onChange: (date: Date) => void;
  minimumDate?: Date;
};

function DateField({ label, enabled, value, onToggle, onChange, minimumDate }: DateFieldProps) {
  const [open, setOpen] = useState(false);
  const [draftDate, setDraftDate] = useState(value);

  const openPicker = () => {
    setDraftDate(value);
    setOpen(true);
  };

  const confirmDate = () => {
    onChange(draftDate);
    setOpen(false);
  };

  return (
    <View>
      <View style={[styles.switchRow, CARD_ROW_LTR]}>
        <Switch
          value={enabled}
          onValueChange={onToggle}
          trackColor={{ false: '#E5E5EA', true: BRAND }}
          thumbColor="#FFFFFF"
        />
        <View style={styles.switchTextBlock}>
          <Text style={styles.switchTitle}>{label}</Text>
        </View>
      </View>
      {enabled ? (
        <>
          <Pressable onPress={openPicker} style={[styles.input, styles.dateInput, CARD_ROW_LTR]}>
            <Text style={styles.dateInputText}>{formatGregorianDateYmd(value)}</Text>
          </Pressable>
          {Platform.OS === 'ios' ? (
            <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
              <Pressable style={styles.dateModalBackdrop} onPress={() => setOpen(false)}>
                <Pressable style={styles.dateModalSheet} onPress={(event) => event.stopPropagation()}>
                  <Text style={styles.dateModalTitle}>اختاري التاريخ</Text>
                  <DateTimePicker
                    value={draftDate}
                    mode="date"
                    display="spinner"
                    minimumDate={minimumDate}
                    locale="en_GB"
                    onChange={(_, nextDate) => {
                      if (nextDate) setDraftDate(nextDate);
                    }}
                  />
                  <TouchableOpacity style={styles.dateModalDone} onPress={confirmDate} activeOpacity={0.85}>
                    <Text style={styles.dateModalDoneText}>تأكيد</Text>
                  </TouchableOpacity>
                </Pressable>
              </Pressable>
            </Modal>
          ) : open ? (
            <DateTimePicker
              value={value}
              mode="date"
              display="default"
              minimumDate={minimumDate}
              onChange={(event, nextDate) => {
                setOpen(false);
                if (event.type !== 'dismissed' && nextDate) {
                  onChange(nextDate);
                }
              }}
            />
          ) : null}
        </>
      ) : null}
    </View>
  );
}

type PromoCodeEditorModalProps = {
  visible: boolean;
  promo?: StylistPromoCode | Partial<StylistPromoCode> | null;
  saving: boolean;
  onClose: () => void;
  onSave: (payload: PromoCodeEditorPayload) => void;
};

export function PromoCodeEditorModal({
  visible,
  promo,
  saving,
  onClose,
  onSave,
}: PromoCodeEditorModalProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(promo));
  const [error, setError] = useState('');

  useEffect(() => {
    if (visible) {
      setForm(toFormState(promo));
      setError('');
    }
  }, [visible, promo]);

  const title = promo?.id ? 'تعديل كود الخصم' : 'كود خصم جديد';

  const handleSave = () => {
    setError('');
    const code = normalizePromoCodeInput(form.code);

    if (!isValidPromoCodeFormat(code)) {
      setError('الكود يجب أن يكون بين 3 و24 حرفاً (أحرف إنجليزية وأرقام).');
      return;
    }

    const value = Number(form.value);
    if (!Number.isFinite(value) || value <= 0) {
      setError('أدخلي قيمة خصم صحيحة.');
      return;
    }

    if (form.hasStartDate && form.hasEndDate && form.endAt < form.startAt) {
      setError('تاريخ الانتهاء يجب أن يكون بعد تاريخ البداية.');
      return;
    }

    onSave({
      code,
      label: form.label,
      discountType: form.discountType,
      value,
      isActive: form.isActive,
      minOrderTotal: form.minOrderTotal,
      maxUsesPerUser: form.maxUsesPerUser,
      maxTotalUses: form.maxTotalUses,
      startAt: form.hasStartDate ? form.startAt : null,
      endAt: form.hasEndDate ? form.endAt : null,
    });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" />
        <KeyboardAvoidingView
          style={styles.modalSheetWrap}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <SafeAreaView edges={['bottom']} style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <View style={[styles.modalHeader, CARD_ROW_LTR]}>
              <View style={styles.modalHeaderSide}>
                <Pressable onPress={onClose} hitSlop={12}>
                  <Ionicons name="close" size={24} color="#8E8E93" />
                </Pressable>
              </View>
              <Text style={styles.modalTitle} numberOfLines={1}>
                {title}
              </Text>
              <View style={styles.modalHeaderSide} />
            </View>

            <ScrollView
              style={styles.modalScroll}
              contentContainerStyle={styles.modalBody}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              bounces
            >
                <View>
                  <FieldLabel>كود الخصم</FieldLabel>
                  <View style={[styles.codeInputRow, CARD_ROW_LTR]}>
                    <TextInput
                      style={[styles.input, styles.codeInput]}
                      value={form.code}
                      onChangeText={(text) =>
                        setForm((current) => ({
                          ...current,
                          code: normalizePromoCodeInput(text),
                        }))
                      }
                      autoCapitalize="characters"
                      autoCorrect={false}
                      placeholder="NOOR20"
                      placeholderTextColor="#C7C7CC"
                      textAlign="right"
                    />
                    <Pressable
                      style={styles.generateButton}
                      onPress={() =>
                        setForm((current) => ({
                          ...current,
                          code: generatePromoCodeSuggestion(),
                        }))
                      }
                    >
                      <Text style={styles.generateButtonText}>توليد</Text>
                    </Pressable>
                  </View>
                </View>

                <View>
                  <FieldLabel>اسم داخلي (اختياري)</FieldLabel>
                  <TextInput
                    style={styles.input}
                    value={form.label}
                    onChangeText={(label) => setForm((current) => ({ ...current, label }))}
                    placeholder="عرض رمضان"
                    placeholderTextColor="#C7C7CC"
                  />
                </View>

                <View>
                  <FieldLabel>نوع الخصم</FieldLabel>
                  <View style={[styles.segmentRow, CARD_ROW_LTR]}>
                    {[
                      { id: 'percent' as const, label: 'نسبة مئوية' },
                      { id: 'amount' as const, label: 'مبلغ ثابت' },
                    ].map((option) => {
                      const active = form.discountType === option.id;
                      return (
                        <Pressable
                          key={option.id}
                          style={[styles.segmentButton, active && styles.segmentButtonActive]}
                          onPress={() =>
                            setForm((current) => ({ ...current, discountType: option.id }))
                          }
                        >
                          <Text
                            style={[
                              styles.segmentButtonText,
                              active && styles.segmentButtonTextActive,
                            ]}
                          >
                            {option.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View>
                  <FieldLabel>
                    {form.discountType === 'amount' ? 'قيمة الخصم (ر.س)' : 'نسبة الخصم (%)'}
                  </FieldLabel>
                  <TextInput
                    style={styles.input}
                    value={form.value}
                    onChangeText={(value) => setForm((current) => ({ ...current, value }))}
                    keyboardType="numeric"
                    placeholder={form.discountType === 'amount' ? '50' : '15'}
                    placeholderTextColor="#C7C7CC"
                  />
                </View>

                <View style={[styles.limitsGrid, CARD_ROW_LTR]}>
                  <View style={styles.limitField}>
                    <FieldLabel>حد أدنى للطلب</FieldLabel>
                    <TextInput
                      style={styles.input}
                      value={form.minOrderTotal}
                      onChangeText={(minOrderTotal) =>
                        setForm((current) => ({ ...current, minOrderTotal }))
                      }
                      keyboardType="numeric"
                      placeholder="200"
                      placeholderTextColor="#C7C7CC"
                    />
                  </View>
                  <View style={styles.limitField}>
                    <FieldLabel>حد الاستخدام الكلي</FieldLabel>
                    <TextInput
                      style={styles.input}
                      value={form.maxTotalUses}
                      onChangeText={(maxTotalUses) =>
                        setForm((current) => ({ ...current, maxTotalUses }))
                      }
                      keyboardType="number-pad"
                      placeholder="50"
                      placeholderTextColor="#C7C7CC"
                    />
                  </View>
                </View>

                <View>
                  <FieldLabel>مرة لكل عميلة</FieldLabel>
                  <TextInput
                    style={styles.input}
                    value={form.maxUsesPerUser}
                    onChangeText={(maxUsesPerUser) =>
                      setForm((current) => ({ ...current, maxUsesPerUser }))
                    }
                    keyboardType="number-pad"
                    placeholder="1 (0 = بدون حد)"
                    placeholderTextColor="#C7C7CC"
                  />
                </View>

                <DateField
                  label="تاريخ البداية"
                  enabled={form.hasStartDate}
                  value={form.startAt}
                  onToggle={(hasStartDate) => setForm((current) => ({ ...current, hasStartDate }))}
                  onChange={(startAt) => setForm((current) => ({ ...current, startAt }))}
                />

                <DateField
                  label="تاريخ الانتهاء"
                  enabled={form.hasEndDate}
                  value={form.endAt}
                  minimumDate={form.hasStartDate ? form.startAt : undefined}
                  onToggle={(hasEndDate) => setForm((current) => ({ ...current, hasEndDate }))}
                  onChange={(endAt) => setForm((current) => ({ ...current, endAt }))}
                />

                <View style={[styles.switchRow, CARD_ROW_LTR]}>
                  <Switch
                    value={form.isActive}
                    onValueChange={(isActive) => setForm((current) => ({ ...current, isActive }))}
                    trackColor={{ false: '#E5E5EA', true: BRAND }}
                    thumbColor="#FFFFFF"
                  />
                  <View style={styles.switchTextBlock}>
                    <Text style={styles.switchTitle}>تفعيل الكود</Text>
                    <Text style={styles.switchSubtitle}>يمكن إيقاف الكود مؤقتاً دون حذفه.</Text>
                  </View>
                </View>

            </ScrollView>

            <View style={styles.modalFooter}>
              {error ? <Text style={styles.footerErrorText}>{error}</Text> : null}
              <Pressable
                style={[styles.saveButton, saving && styles.saveButtonDisabled]}
                disabled={saving}
                onPress={handleSave}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.saveButtonText}>
                    {promo?.id ? 'حفظ التعديلات' : 'إنشاء الكود'}
                  </Text>
                )}
              </Pressable>
            </View>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 16, 20, 0.42)',
    justifyContent: 'flex-end',
  },
  modalSheetWrap: {
    width: '100%',
    maxHeight: '92%',
  },
  modalSheet: {
    maxHeight: '100%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  modalHandle: {
    alignSelf: 'center',
    width: 42,
    height: 5,
    borderRadius: 999,
    backgroundColor: '#D1D1D6',
    marginTop: 10,
    marginBottom: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingBottom: 12,
    width: '100%',
  },
  modalHeaderSide: {
    width: 34,
    alignItems: 'flex-start',
    justifyContent: 'center',
    flexShrink: 0,
  },
  modalTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
    color: '#1C1C1E',
    ...TEXT_RTL,
  },
  modalScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  modalBody: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    gap: 14,
  },
  modalFooter: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(60,60,67,0.12)',
    backgroundColor: '#FFFFFF',
  },
  fieldLabelWrap: {
    ...CARD_ROW_LTR,
    alignItems: 'flex-end',
    width: '100%',
    marginBottom: 8,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8E8E93',
    ...TEXT_RTL,
  },
  input: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(60,60,67,0.12)',
    backgroundColor: '#FAFAFC',
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 14 : 10,
    fontSize: 16,
    color: '#1C1C1E',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  codeInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
  },
  codeInput: {
    flex: 1,
    writingDirection: 'ltr',
  },
  generateButton: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(0, 0, 0, 0.06)',
  },
  generateButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B4FA3',
    ...TEXT_RTL,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
  },
  segmentButton: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#F2F2F7',
  },
  segmentButtonActive: {
    backgroundColor: 'rgba(0, 0, 0, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(152, 132, 180, 0.35)',
  },
  segmentButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8E8E93',
    ...TEXT_RTL,
  },
  segmentButtonTextActive: {
    color: '#6B4FA3',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    width: '100%',
  },
  switchTextBlock: {
    flex: 1,
    minWidth: 0,
    alignItems: 'flex-end',
    paddingLeft: 12,
    gap: 4,
  },
  switchTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1E',
    ...TEXT_RTL,
    width: '100%',
  },
  switchSubtitle: {
    fontSize: 12,
    lineHeight: 18,
    color: '#8E8E93',
    ...TEXT_RTL,
    width: '100%',
  },
  limitsGrid: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  limitField: {
    flex: 1,
  },
  saveButton: {
    borderRadius: 18,
    backgroundColor: BRAND,
    paddingVertical: 16,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.55,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  footerErrorText: {
    fontSize: 13,
    color: '#C24141',
    ...TEXT_RTL,
    width: '100%',
    marginBottom: 10,
  },
  dateInput: {
    marginTop: 8,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  dateInputText: {
    color: '#1C1C1E',
    fontSize: 16,
    textAlign: 'right',
    writingDirection: 'ltr',
    alignSelf: 'flex-end',
    width: '100%',
  },
  dateModalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(16, 16, 20, 0.42)',
  },
  dateModalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },
  dateModalTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#1C1C1E',
    ...TEXT_RTL,
    width: '100%',
    marginBottom: 8,
  },
  dateModalDone: {
    marginTop: 8,
    borderRadius: 14,
    backgroundColor: BRAND,
    paddingVertical: 14,
    alignItems: 'center',
  },
  dateModalDoneText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
