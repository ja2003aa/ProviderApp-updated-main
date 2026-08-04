import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { Ionicons } from '@expo/vector-icons';
import { GlassModal } from '../ui';
import { CustomTextInput } from '../ui/CustomTextInput';
import { DesignSystem } from '../../utils/designSystem';
import {
  DETAILS_MODAL_FROST_OPACITY,
  eventDetailsModalStyles as styles,
} from './eventDetailsModalTheme';
import { PersonalEventColorPicker } from './PersonalEventColorPicker';

type PersonalEventModalProps = {
  visible: boolean;
  onClose: () => void;
  day: Date;
  initialStart: Date;
  initialEnd: Date;
  eventTitle: string;
  placeName: string;
  personName: string;
  eventColor: string;
  onEventTitleChange: (v: string) => void;
  onPlaceNameChange: (v: string) => void;
  onPersonNameChange: (v: string) => void;
  onColorChange: (color: string) => void;
  onStartChange: (d: Date) => void;
  onEndChange: (d: Date) => void;
  onSave: () => void;
  saving: boolean;
  isEdit?: boolean;
};

const HOUR12_OPTIONS = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTE_OPTIONS = Array.from({ length: 12 }, (_, i) => i * 5);
const PERIOD_OPTIONS: Array<'ص' | 'م'> = ['م', 'ص'];

function snapToFiveMinuteInterval(minute: number): number {
  const snapped = Math.round(minute / 5) * 5;
  return snapped >= 60 ? 0 : snapped;
}

function mergeTimeOntoDay(day: Date, time: Date): Date {
  const out = new Date(day);
  out.setHours(time.getHours(), time.getMinutes(), 0, 0);
  return out;
}

function to12HourParts(d: Date): { hour12: number; minute: number; period: 'ص' | 'م' } {
  const h24 = d.getHours();
  const period: 'ص' | 'م' = h24 >= 12 ? 'م' : 'ص';
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { hour12, minute: d.getMinutes(), period };
}

function to24Hour(hour12: number, period: 'ص' | 'م'): number {
  if (period === 'ص') return hour12 === 12 ? 0 : hour12;
  return hour12 === 12 ? 12 : hour12 + 12;
}

function merge12HourOntoDay(
  day: Date,
  hour12: number,
  minute: number,
  period: 'ص' | 'م'
): Date {
  const out = new Date(day);
  out.setHours(to24Hour(hour12, period), minute, 0, 0);
  return out;
}

function formatTimeLabel(d: Date) {
  const { hour12, minute, period } = to12HourParts(d);
  if (minute === 0) return `${hour12} ${period}`;
  return `${hour12}:${String(minute).padStart(2, '0')} ${period}`;
}

function ModalTitle({
  title,
  onClose,
}: {
  title: string;
  onClose: () => void;
}) {
  return (
    <View style={styles.header}>
      <Text style={styles.title}>{title}</Text>
      <TouchableOpacity
        onPress={onClose}
        style={styles.closeButton}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityLabel="إغلاق"
      >
        <Ionicons
          name="close"
          size={20}
          color={DesignSystem.colors.textSecondary}
        />
      </TouchableOpacity>
    </View>
  );
}

function ArabicTimeWheel({
  value,
  day,
  onChange,
}: {
  value: Date;
  day: Date;
  onChange: (d: Date) => void;
}) {
  const parts = to12HourParts(value);
  const [hour12, setHour12] = useState(parts.hour12);
  const [minute, setMinute] = useState(snapToFiveMinuteInterval(parts.minute));
  const [period, setPeriod] = useState<'ص' | 'م'>(parts.period);

  useEffect(() => {
    const p = to12HourParts(value);
    const snappedMinute = snapToFiveMinuteInterval(p.minute);
    setHour12(p.hour12);
    setMinute(snappedMinute);
    setPeriod(p.period);
    if (snappedMinute !== p.minute) {
      onChange(merge12HourOntoDay(day, p.hour12, snappedMinute, p.period));
    }
  }, [value, day, onChange]);

  const emitChange = (h: number, m: number, p: 'ص' | 'م') => {
    onChange(merge12HourOntoDay(day, h, m, p));
  };

  return (
    <View style={styles.arabicWheelClip}>
      <View style={styles.arabicWheelRow}>
        <View style={styles.arabicWheelColumn}>
          <Picker
            selectedValue={minute}
            onValueChange={(m) => {
              setMinute(m);
              emitChange(hour12, m, period);
            }}
            style={styles.arabicWheelPicker}
            itemStyle={styles.arabicWheelPickerItem}
          >
            {MINUTE_OPTIONS.map((m) => (
              <Picker.Item
                key={m}
                label={String(m).padStart(2, '0')}
                value={m}
              />
            ))}
          </Picker>
        </View>
        <View style={styles.arabicWheelColumn}>
          <Picker
            selectedValue={hour12}
            onValueChange={(h) => {
              setHour12(h);
              emitChange(h, minute, period);
            }}
            style={styles.arabicWheelPicker}
            itemStyle={styles.arabicWheelPickerItem}
          >
            {HOUR12_OPTIONS.map((h) => (
              <Picker.Item key={h} label={String(h)} value={h} />
            ))}
          </Picker>
        </View>
        <View style={styles.arabicWheelColumn}>
          <Picker
            selectedValue={period}
            onValueChange={(p) => {
              setPeriod(p);
              emitChange(hour12, minute, p);
            }}
            style={styles.arabicWheelPicker}
            itemStyle={styles.arabicWheelPickerItem}
          >
            {PERIOD_OPTIONS.map((p) => (
              <Picker.Item key={p} label={p} value={p} />
            ))}
          </Picker>
        </View>
      </View>
    </View>
  );
}

export function PersonalEventModal({
  visible,
  onClose,
  day,
  initialStart,
  initialEnd,
  eventTitle,
  placeName,
  personName,
  eventColor,
  onEventTitleChange,
  onPlaceNameChange,
  onPersonNameChange,
  onColorChange,
  onStartChange,
  onEndChange,
  onSave,
  saving,
  isEdit,
}: PersonalEventModalProps) {
  const [pickerMode, setPickerMode] = useState<'start' | 'end' | null>(null);

  const start = useMemo(
    () => mergeTimeOntoDay(day, initialStart),
    [day, initialStart]
  );
  const end = useMemo(
    () => mergeTimeOntoDay(day, initialEnd),
    [day, initialEnd]
  );

  useEffect(() => {
    if (visible) setPickerMode(null);
  }, [visible]);

  if (!visible) return null;

  return (
    <GlassModal
      visible={visible}
      onClose={onClose}
      style={styles.modal}
      contentPadding={14}
      frostOpacity={DETAILS_MODAL_FROST_OPACITY}
    >
      <View style={styles.modalContent}>
        <ModalTitle
          title={isEdit ? 'تعديل حدث شخصي' : 'حدث شخصي'}
          onClose={onClose}
        />

        <ScrollView
          showsVerticalScrollIndicator={false}
          bounces={false}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.section}>
            <View style={styles.sectionCardPadded}>
              <View>
                <Text style={styles.fieldLabel}>الحدث</Text>
                <CustomTextInput
                  style={styles.fieldInput}
                  placeholder="اجتماع، مناسبة خاصة"
                  value={eventTitle}
                  onChangeText={onEventTitleChange}
                />
              </View>
              <View>
                <Text style={styles.fieldLabel}>المكان</Text>
                <CustomTextInput
                  style={styles.fieldInput}
                  value={placeName}
                  onChangeText={onPlaceNameChange}
                />
              </View>
              <View>
                <Text style={styles.fieldLabel}>الشخص</Text>
                <CustomTextInput
                  style={styles.fieldInput}
                  value={personName}
                  onChangeText={onPersonNameChange}
                />
              </View>

              <View style={styles.timeSectionInCard}>
                <View style={styles.timeInlineRow}>
                  <View style={styles.infoIconWrap}>
                    <Ionicons
                      name="time-outline"
                      size={16}
                      color={DesignSystem.colors.calendarSecondary}
                    />
                  </View>
                  <TouchableOpacity
                    style={[
                      styles.timeInlineTap,
                      pickerMode === 'start' && styles.timeInlineTapActive,
                    ]}
                    onPress={() =>
                      setPickerMode((mode) => (mode === 'start' ? null : 'start'))
                    }
                    activeOpacity={0.7}
                  >
                    <Text style={styles.timeInlineLabel}>من</Text>
                    <Text style={styles.timeInlineValue}>{formatTimeLabel(start)}</Text>
                  </TouchableOpacity>
                  <Text style={styles.timeInlineDivider}>·</Text>
                  <TouchableOpacity
                    style={[
                      styles.timeInlineTap,
                      pickerMode === 'end' && styles.timeInlineTapActive,
                    ]}
                    onPress={() =>
                      setPickerMode((mode) => (mode === 'end' ? null : 'end'))
                    }
                    activeOpacity={0.7}
                  >
                    <Text style={styles.timeInlineLabel}>إلى</Text>
                    <Text style={styles.timeInlineValue}>{formatTimeLabel(end)}</Text>
                  </TouchableOpacity>
                </View>

                {pickerMode === 'start' ? (
                  <ArabicTimeWheel
                    value={start}
                    day={day}
                    onChange={onStartChange}
                  />
                ) : null}

                {pickerMode === 'end' ? (
                  <ArabicTimeWheel
                    value={end}
                    day={day}
                    onChange={onEndChange}
                  />
                ) : null}

                <PersonalEventColorPicker
                  eventColor={eventColor}
                  onColorChange={onColorChange}
                  style={pickerMode ? styles.colorPickerTight : undefined}
                />
              </View>
            </View>
          </View>

          <View style={styles.footer}>
            <TouchableOpacity
              style={[
                styles.primaryButton,
                (saving || !eventTitle.trim()) && styles.primaryButtonDisabled,
              ]}
              onPress={onSave}
              disabled={saving || !eventTitle.trim()}
              activeOpacity={0.8}
            >
              {saving ? (
                <ActivityIndicator color={DesignSystem.colors.white} size="small" />
              ) : (
                <Text style={styles.primaryButtonText}>
                  {isEdit ? 'حفظ التعديلات' : 'إضافة'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </GlassModal>
  );
}
