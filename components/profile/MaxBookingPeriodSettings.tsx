import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  StyleSheet,
  TouchableWithoutFeedback,
  Modal,
  Platform,
  ActivityIndicator,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';
import { toLocalISODate } from '../../lib/time';
import { providerFirebaseApi as providerApi } from '../../lib/provider/firebase-provider-api';
import type { ProviderProfile } from '../../lib/provider/types';
import { DesignSystem } from '../../utils/designSystem';
import { Rtl } from '../../lib/setupRTL';
import { BackButton, NumberStepper } from '../ui';
import {
  WORKING_HOURS_SAVE_LABEL,
  workingHoursSaveButtonStyles,
} from '../working-hours/working-hours-save-button';
import { workingHoursScreenTitleStyle } from '../working-hours/working-hours-styles';

const DS = DesignSystem.colors;
const ACCENT = DS.primaryLight;
const CARD_BORDER = '#e5e5ea';
const CHIP_IDLE_BORDER = '#e5e5ea';
const SUBTLE_FILL = 'rgba(28, 28, 30, 0.06)';

interface Props {
  onBack?: () => void;
  onSaved?: () => void;
}

export function MaxBookingPeriodSettings({ onBack, onSaved }: Props) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [maxBookingPeriodType, setMaxBookingPeriodType] = useState<'months' | 'custom' | null>(null);
  const [maxBookingMonths, setMaxBookingMonths] = useState(3);
  const [maxBookingDate, setMaxBookingDate] = useState<Date | null>(null);
  const [showMaxBookingDatePicker, setShowMaxBookingDatePicker] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const p = await providerApi.getProfile();
        setMaxBookingPeriodType(p.maxBookingPeriodType ?? null);
        setMaxBookingMonths(p.maxBookingMonths ?? 3);
        if (p.maxBookingDate) {
          setMaxBookingDate(new Date(`${p.maxBookingDate}T00:00:00`));
        } else {
          setMaxBookingDate(null);
        }
      } catch (e) {
        console.error('Failed to load max booking settings:', e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const summary = (): string => {
    if (!maxBookingPeriodType) return 'غير محددة — الحجز مفتوح بدون حد أقصى';
    if (maxBookingPeriodType === 'months') {
      return `${maxBookingMonths} ${maxBookingMonths === 1 ? 'شهر' : 'أشهر'} من اليوم`;
    }
    if (maxBookingDate) {
      return `حتى ${format(maxBookingDate, 'd MMMM yyyy', { locale: ar })}`;
    }
    return 'تاريخ مخصص — اختاري التاريخ';
  };

  const onSave = async () => {
    if (maxBookingPeriodType === 'custom' && !maxBookingDate) {
      Alert.alert('تنبيه', 'يرجى اختيار التاريخ المحدد.');
      return;
    }

    setSaving(true);
    try {
      const updates: Partial<ProviderProfile> = {
        maxBookingPeriodType,
        maxBookingMonths: maxBookingPeriodType === 'months' ? maxBookingMonths : null,
        maxBookingDate:
          maxBookingPeriodType === 'custom' && maxBookingDate
            ? toLocalISODate(maxBookingDate)
            : null,
      };
      await providerApi.updateProfile(updates);
      onSaved?.();
      Alert.alert('تم الحفظ', 'تم تحديث إعدادات الفترة القصوى للحجز بنجاح.');
    } catch (error) {
      console.error('Error saving max booking period:', error);
      Alert.alert('خطأ', 'فشل حفظ الإعدادات. يرجى المحاولة مرة أخرى.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator size="small" color={ACCENT} />
      </View>
    );
  }

  return (
    <View style={styles.pageContent}>
      {onBack ? (
        <View style={[styles.headerRow, Rtl.rowLtr]}>
          <View style={styles.headerSide} />
          <Text style={styles.screenTitle}>الفترة القصوى للحجز</Text>
          <BackButton onPress={onBack} />
        </View>
      ) : null}

      <View style={styles.hintWrap}>
        <Text style={onBack ? styles.screenHint : styles.hintText}>
          حددي الفترة القصوى التي يمكن للعميلات الحجز خلالها. المواعيد بعد هذه الفترة ستكون محجوبة حتى يتم تحديد ساعات العمل لها.
        </Text>
      </View>

      <View style={[styles.field, Rtl.rowLtr]}>
        <Text style={styles.label}>نوع الفترة</Text>
        <View style={[styles.segmentRow, Rtl.rowLtr]}>
          <TouchableOpacity
            onPress={() => setMaxBookingPeriodType('custom')}
            style={[styles.segment, maxBookingPeriodType === 'custom' && styles.segmentActive]}
          >
            <Text style={[styles.segmentText, maxBookingPeriodType === 'custom' && styles.segmentTextActive]}>
              تاريخ محدد
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setMaxBookingPeriodType('months')}
            style={[styles.segment, maxBookingPeriodType === 'months' && styles.segmentActive]}
          >
            <Text style={[styles.segmentText, maxBookingPeriodType === 'months' && styles.segmentTextActive]}>
              بعد عدد من الأشهر
            </Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          onPress={() => setMaxBookingPeriodType(null)}
          style={styles.clearLink}
        >
          <Text style={styles.clearLinkText}>إلغاء التحديد (حجز مفتوح)</Text>
        </TouchableOpacity>
      </View>

      {maxBookingPeriodType === 'months' && (
        <View style={[styles.field, Rtl.rowLtr]}>
          <Text style={styles.label}>عدد الأشهر</Text>
          <NumberStepper
            value={maxBookingMonths}
            onChange={setMaxBookingMonths}
            min={1}
            max={12}
          />
        </View>
      )}

      {maxBookingPeriodType === 'custom' && (
        <View style={[styles.field, Rtl.rowLtr]}>
          <Text style={styles.label}>التاريخ المحدد</Text>
          <TouchableOpacity
            onPress={() => setShowMaxBookingDatePicker(true)}
            style={[styles.fieldBtn, Rtl.rowLtr]}
          >
            <Ionicons name="calendar-outline" size={20} color={DS.textSecondary} />
            <Text style={styles.fieldBtnText}>
              {maxBookingDate
                ? format(maxBookingDate, 'EEEE، d MMMM yyyy', { locale: ar })
                : 'اختاري التاريخ'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {maxBookingPeriodType ? (
        <View style={styles.summaryWrap}>
          <Text style={styles.summaryText}>{summary()}</Text>
        </View>
      ) : null}

      {maxBookingPeriodType ? (
        <TouchableOpacity
          onPress={onSave}
          style={[
            workingHoursSaveButtonStyles.button,
            saving && workingHoursSaveButtonStyles.buttonDisabled,
          ]}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={workingHoursSaveButtonStyles.buttonText}>{WORKING_HOURS_SAVE_LABEL}</Text>
          )}
        </TouchableOpacity>
      ) : null}

      <Modal
        visible={showMaxBookingDatePicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowMaxBookingDatePicker(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableWithoutFeedback onPress={() => setShowMaxBookingDatePicker(false)}>
            <View style={{ flex: 1 }} />
          </TouchableWithoutFeedback>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitleCentered}>اختاري التاريخ</Text>
            <View style={styles.pickerWrapCentered}>
              <DateTimePicker
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                value={maxBookingDate || new Date()}
                minimumDate={new Date()}
                onChange={(_event, date) => {
                  if (Platform.OS === 'android') {
                    setShowMaxBookingDatePicker(false);
                  }
                  if (date) {
                    setMaxBookingDate(date);
                  }
                }}
              />
            </View>
            {Platform.OS === 'ios' && (
              <TouchableOpacity
                onPress={() => setShowMaxBookingDatePicker(false)}
                style={styles.modalButtonCentered}
              >
                <Text style={styles.modalButtonConfirmText}>تأكيد</Text>
              </TouchableOpacity>
            )}
          </View>
          <TouchableWithoutFeedback onPress={() => setShowMaxBookingDatePicker(false)}>
            <View style={{ flex: 1 }} />
          </TouchableWithoutFeedback>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  pageContent: {
    alignSelf: 'stretch',
    width: '100%',
  },
  loadingWrap: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  headerSide: {
    width: 34,
  },
  screenTitle: {
    ...workingHoursScreenTitleStyle,
  },
  hintWrap: {
    width: '100%',
    marginBottom: 16,
    ...Rtl.rowLtr,
  },
  screenHint: {
    fontSize: 13,
    color: DS.textSecondary,
    lineHeight: 20,
    width: '100%',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  hintText: {
    fontSize: 13,
    color: DS.textSecondary,
    lineHeight: 20,
    width: '100%',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  field: {
    marginBottom: 16,
    width: '100%',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#666666',
    marginBottom: 8,
    width: '100%',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segment: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: CHIP_IDLE_BORDER,
    backgroundColor: '#fff',
    alignItems: 'stretch',
  },
  segmentActive: {
    backgroundColor: ACCENT,
    borderColor: ACCENT,
  },
  segmentText: {
    color: '#555555',
    fontWeight: '500',
    fontSize: 14,
    alignSelf: 'stretch',
    ...Rtl.text,
  },
  segmentTextActive: {
    color: '#fff',
    fontWeight: '600',
  },
  clearLink: {
    marginTop: 10,
    alignSelf: 'flex-end',
  },
  clearLinkText: {
    fontSize: 13,
    color: DS.textSecondary,
    textDecorationLine: 'underline',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  selectWrap: {
    position: 'relative',
    zIndex: 1001,
  },
  selectTrigger: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: CHIP_IDLE_BORDER,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectTriggerText: {
    flex: 1,
    color: DS.textPrimary,
    fontSize: 16,
    ...Rtl.text,
  },
  dropdown: {
    position: 'absolute',
    top: '100%',
    right: 0,
    left: 0,
    marginTop: 4,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    maxHeight: 200,
    zIndex: 1000,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  dropdownItem: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: CARD_BORDER,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
  },
  dropdownItemSelected: {
    backgroundColor: SUBTLE_FILL,
  },
  dropdownItemText: {
    flex: 1,
    color: DS.textPrimary,
    fontSize: 16,
    ...Rtl.text,
  },
  dropdownItemTextSelected: {
    color: ACCENT,
    fontWeight: '600',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999,
  },
  fieldBtn: {
    padding: 12,
    borderWidth: 1,
    borderColor: CHIP_IDLE_BORDER,
    borderRadius: 12,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    alignSelf: 'stretch',
  },
  fieldBtnText: {
    color: DS.textPrimary,
    flex: 1,
    alignSelf: 'stretch',
    ...Rtl.text,
  },
  summaryWrap: {
    width: '100%',
    marginBottom: 12,
    ...Rtl.rowLtr,
  },
  summaryText: {
    fontSize: 13,
    color: ACCENT,
    width: '100%',
    alignSelf: 'stretch',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
    paddingTop: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  modalTitleCentered: {
    fontSize: 16,
    fontWeight: '600',
    color: DS.textPrimary,
    textAlign: 'center',
    writingDirection: 'rtl',
    marginBottom: 8,
    width: '100%',
  },
  pickerWrapCentered: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  modalButtonCentered: {
    alignSelf: 'center',
    minWidth: 140,
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 12,
    backgroundColor: ACCENT,
    alignItems: 'center',
    marginTop: 8,
  },
  modalButtonConfirmText: {
    color: '#fff',
    fontWeight: '600',
    ...Rtl.text,
  },
});
