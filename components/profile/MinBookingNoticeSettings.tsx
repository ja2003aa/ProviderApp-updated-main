import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { providerFirebaseApi as providerApi } from '../../lib/provider/firebase-provider-api';
import type { ProviderProfile } from '../../lib/provider/types';
import { getMinNoticeSummary } from '../../lib/booking/bookingWindow';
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
const CHIP_IDLE_BORDER = '#e5e5ea';

interface Props {
  onBack?: () => void;
  onSaved?: () => void;
}

export function MinBookingNoticeSettings({ onBack, onSaved }: Props) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [noticeType, setNoticeType] = useState<'hours' | 'days' | null>(null);
  const [noticeValue, setNoticeValue] = useState(2);

  useEffect(() => {
    (async () => {
      try {
        const p = await providerApi.getProfile();
        setNoticeType(p.minBookingNoticeType ?? null);
        setNoticeValue(p.minBookingNoticeValue ?? 2);
      } catch (e) {
        console.error('Failed to load min booking notice settings:', e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const onSave = async () => {
    if (!noticeType) {
      Alert.alert('تنبيه', 'يرجى اختيار نوع المدة أو إلغاء التحديد.');
      return;
    }

    setSaving(true);
    try {
      const updates: Partial<ProviderProfile> = {
        minBookingNoticeType: noticeType,
        minBookingNoticeValue: noticeValue,
      };
      await providerApi.updateProfile(updates);
      onSaved?.();
      Alert.alert('تم الحفظ', 'تم تحديث أقرب موعد للحجز بنجاح.');
    } catch (error) {
      console.error('Error saving min booking notice:', error);
      Alert.alert('خطأ', 'فشل حفظ الإعدادات. يرجى المحاولة مرة أخرى.');
    } finally {
      setSaving(false);
    }
  };

  const onClear = async () => {
    setSaving(true);
    try {
      const updates: Partial<ProviderProfile> = {
        minBookingNoticeType: null,
        minBookingNoticeValue: null,
      };
      await providerApi.updateProfile(updates);
      setNoticeType(null);
      onSaved?.();
      Alert.alert('تم الحفظ', 'تم إلغاء الحد الأدنى لموعد الحجز.');
    } catch (error) {
      console.error('Error clearing min booking notice:', error);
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

  const summaryProfile = {
    minBookingNoticeType: noticeType,
    minBookingNoticeValue: noticeType ? noticeValue : null,
  };

  return (
    <View style={styles.pageContent}>
      {onBack ? (
        <View style={[styles.headerRow, Rtl.rowLtr]}>
          <View style={styles.headerSide} />
          <Text style={styles.screenTitle}>أقرب موعد للحجز</Text>
          <BackButton onPress={onBack} />
        </View>
      ) : null}

      <View style={styles.hintWrap}>
        <Text textAlign="right" style={onBack ? styles.screenHint : styles.hintText}>
          حددي أقرب وقت يمكن للعميلات الحجز فيه. مثلاً: يوم كامل مسبقاً، أو ساعتين على الأقل في نفس اليوم.
        </Text>
      </View>

      <View style={[styles.field, Rtl.rowLtr]}>
        <Text style={styles.label}>نوع المدة</Text>
        <View style={[styles.segmentRow, Rtl.rowLtr]}>
          <TouchableOpacity
            onPress={() => {
              setNoticeType('days');
              setNoticeValue(1);
            }}
            style={[styles.segment, noticeType === 'days' && styles.segmentActive]}
          >
            <Text style={[styles.segmentText, noticeType === 'days' && styles.segmentTextActive]}>
              بالأيام
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              setNoticeType('hours');
              setNoticeValue(2);
            }}
            style={[styles.segment, noticeType === 'hours' && styles.segmentActive]}
          >
            <Text style={[styles.segmentText, noticeType === 'hours' && styles.segmentTextActive]}>
              بالساعات
            </Text>
          </TouchableOpacity>
        </View>
        {noticeType ? (
          <TouchableOpacity onPress={onClear} style={styles.clearLink} disabled={saving}>
            <Text style={styles.clearLinkText}>إلغاء التحديد (بدون حد أدنى)</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {noticeType ? (
        <View style={[styles.field, Rtl.rowLtr]}>
          <Text style={styles.label}>{noticeType === 'hours' ? 'عدد الساعات' : 'عدد الأيام'}</Text>
          <NumberStepper
            value={noticeValue}
            onChange={setNoticeValue}
            min={1}
            max={noticeType === 'hours' ? 48 : 30}
          />
        </View>
      ) : null}

      {noticeType ? (
        <View style={styles.summaryWrap}>
          <Text style={styles.summaryText}>{getMinNoticeSummary(summaryProfile)}</Text>
        </View>
      ) : null}

      {noticeType ? (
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
    alignSelf: 'stretch',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  hintText: {
    fontSize: 13,
    color: DS.textSecondary,
    lineHeight: 20,
    width: '100%',
    alignSelf: 'stretch',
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
});
