import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePlatformSettings } from '../../context/PlatformSettingsContext';
import { PLATFORM_SETTING_MESSAGES } from '../../lib/platform/platformSettings';
import { DesignSystem } from '../../utils/designSystem';

export function PlatformAccessGate() {
  const settings = usePlatformSettings();

  let title = '';
  let body = '';
  let icon: 'construct-outline' | 'cloud-download-outline' = 'construct-outline';

  if (settings.maintenanceMode) {
    title = 'صيانة';
    body = PLATFORM_SETTING_MESSAGES.maintenance;
    icon = 'construct-outline';
  } else if (settings.forceAppUpdate) {
    title = 'تحديث مطلوب';
    body = PLATFORM_SETTING_MESSAGES.forceUpdate;
    icon = 'cloud-download-outline';
  } else {
    return null;
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => {}} statusBarTranslucent>
      <View style={styles.overlay} pointerEvents="auto">
        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <Ionicons name={icon} size={28} color="#fff" />
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.body}>{body}</Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 10, 35, 0.62)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: DesignSystem.borderRadius['3xl'],
    paddingHorizontal: 22,
    paddingVertical: 28,
    alignItems: 'center',
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: DesignSystem.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: DesignSystem.colors.textPrimary,
    textAlign: 'center',
    marginBottom: 8,
  },
  body: {
    fontSize: 15,
    lineHeight: 24,
    color: DesignSystem.colors.textSecondary,
    textAlign: 'center',
  },
});
