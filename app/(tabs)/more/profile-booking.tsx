import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AccountPageShell } from '../../../components/profile/AccountPageShell';
import { BookingLinkCard } from '../../../components/profile/BookingLinkCard';
import { MaxBookingPeriodSettings } from '../../../components/profile/MaxBookingPeriodSettings';
import { MinBookingNoticeSettings } from '../../../components/profile/MinBookingNoticeSettings';
import { accountPageStyles as styles, ACCENT } from '../../../components/profile/account-page-styles';
import { normalizeArabicDigits as normArDigits } from '../../../lib/arabicDigits';
import { useProviderProfileSection } from '../../../hooks/useProviderProfileSection';

const normalizeArabicDigits = normArDigits;

export default function ProfileBookingPage() {
  const { profile, loading, saving, save } = useProviderProfileSection();
  const [bufferTimeMinutes, setBufferTimeMinutes] = useState('');
  const [editingBufferTime, setEditingBufferTime] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setBufferTimeMinutes(
      profile.bufferTimeMinutes != null ? String(profile.bufferTimeMinutes) : ''
    );
  }, [profile]);

  const handleSave = async () => {
    await save({
      bufferTimeMinutes: bufferTimeMinutes.trim()
        ? (() => {
            const parsed = parseInt(normalizeArabicDigits(bufferTimeMinutes), 10);
            return isNaN(parsed) ? null : Math.max(0, parsed);
          })()
        : null,
    });
  };

  return (
    <AccountPageShell
      title="إعدادات الحجز"
      loading={loading}
      saving={saving}
      onSave={handleSave}
    >
      {profile?.id ? <BookingLinkCard stylistId={profile.id} /> : null}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>قواعد الحجز</Text>

        <View style={styles.field}>
          <Text style={styles.label}>المدة الفاصلة بين الحجوزات (بالدقائق)</Text>
          <Text style={styles.hintText}>المدة المطلوبة للتنقل بين المواقع</Text>
          {editingBufferTime || !bufferTimeMinutes ? (
            <View style={styles.bufferTimeInputContainer}>
              <TextInput
                value={bufferTimeMinutes}
                onChangeText={(v) => setBufferTimeMinutes(normalizeArabicDigits(v))}
                style={styles.input}
                placeholder="0"
                keyboardType="numeric"
                textAlign="right"
                autoFocus={editingBufferTime}
                onBlur={() => {
                  if (bufferTimeMinutes.trim()) setEditingBufferTime(false);
                }}
              />
              {bufferTimeMinutes ? (
                <TouchableOpacity
                  style={styles.bufferTimeSaveBtn}
                  onPress={() => setEditingBufferTime(false)}
                >
                  <Ionicons name="checkmark" size={18} color="#fff" />
                </TouchableOpacity>
              ) : null}
            </View>
          ) : (
            <TouchableOpacity
              style={styles.bufferTimeDisplay}
              onPress={() => setEditingBufferTime(true)}
              activeOpacity={0.7}
            >
              <Text style={styles.bufferTimeDisplayText}>{bufferTimeMinutes} دقيقة</Text>
              <Ionicons name="create-outline" size={18} color={ACCENT} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>أقرب موعد للحجز</Text>
          <MinBookingNoticeSettings />
        </View>

        <View style={[styles.field, { marginBottom: 0 }]}>
          <Text style={styles.label}>الفترة القصوى المتاحة للحجز</Text>
          <MaxBookingPeriodSettings />
        </View>
      </View>
    </AccountPageShell>
  );
}
