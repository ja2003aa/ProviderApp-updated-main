import React, { useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Linking,
  Alert,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignSystem } from '../../utils/designSystem';
import {
  buildActivationWhatsappMessage,
  markStylistWhatsappOpened,
  type ActivationWhatsappContext,
} from '../../lib/provider/provider-stylist-auth';
import { getSupportConfig, whatsappNumberToDigits } from '../../lib/config/support';

type StepStatus = 'done' | 'inProgress' | 'locked';

type ActivationStep = {
  key: string;
  label: string;
  status: StepStatus;
};

const STEPS: ActivationStep[] = [
  { key: 'create', label: 'إنشاء حساب النشاط', status: 'done' },
  { key: 'verify', label: 'التحقق من المستندات', status: 'inProgress' },
  { key: 'activate', label: 'تفعيل الحساب', status: 'locked' },
  { key: 'setup', label: 'إعداد الصفحة', status: 'locked' },
  { key: 'publish', label: 'النشر للعملاء', status: 'locked' },
];

type Props = {
  visible: boolean;
  context: ActivationWhatsappContext;
  /** Optional escape hatch — e.g. logout link. We never auto-close on backdrop. */
  onSignOut?: () => void;
};

export function AccountActivationModal({ visible, context, onSignOut }: Props) {
  const [opening, setOpening] = useState(false);

  const supportPhone = useMemo(() => {
    const { whatsappNumber } = getSupportConfig();
    return whatsappNumberToDigits(whatsappNumber);
  }, []);

  const handleOpenWhatsApp = async () => {
    if (opening) return;
    setOpening(true);
    try {
      const message = buildActivationWhatsappMessage(context);
      const encoded = encodeURIComponent(message);
      const waUrl = `whatsapp://send?phone=${supportPhone}&text=${encoded}`;
      const webUrl = `https://wa.me/${supportPhone}?text=${encoded}`;

      let opened = false;
      try {
        const canOpenNative = await Linking.canOpenURL(waUrl);
        if (canOpenNative) {
          await Linking.openURL(waUrl);
          opened = true;
        }
      } catch {
        // Some platforms throw on canOpenURL for custom schemes — fall back to web URL.
      }

      if (!opened) {
        await Linking.openURL(webUrl);
        opened = true;
      }

      // Stamp Firestore even if the user backs out of WhatsApp — this records the intent.
      try {
        await markStylistWhatsappOpened(context.stylistId);
      } catch (err) {
        console.warn('Failed to stamp legal.whatsappOpenedAt', err);
      }
    } catch (err: any) {
      console.error('Open WhatsApp failed', err);
      Alert.alert(
        'تعذّر فتح واتساب',
        'تأكدي من تثبيت تطبيق واتساب أو من اتصالك بالإنترنت.',
        [{ text: 'حسناً' }]
      );
    } finally {
      setOpening(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      // No close-on-back: the dashboard is gated until activation is in progress.
      onRequestClose={() => {}}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.handle} />

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.iconCircle}>
              <Ionicons name="checkmark" size={32} color="#fff" />
            </View>

            <Text style={styles.title}>تم إنشاء حساب نشاطك بنجاح</Text>

            <Text style={styles.subtitle}>
              حسابك ليس مفعلاً بعد ولن يكون نشاطك ظاهراً للعملاء حتى يتم تفعيله.
              {'\n'}
              الخطوة التالية: إرسال المستندات الرسمية عبر واتساب لمراجعتها.
            </Text>

            <View style={styles.stepsCard}>
              <Text style={styles.stepsTitle}>خطوات التفعيل</Text>
              {STEPS.map((step, idx) => (
                <StepRow key={step.key} step={step} index={idx + 1} />
              ))}
            </View>

            <TouchableOpacity
              style={[styles.ctaButton, opening && styles.ctaButtonDisabled]}
              onPress={handleOpenWhatsApp}
              activeOpacity={0.9}
              disabled={opening}
            >
              {opening ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons
                    name="logo-whatsapp"
                    size={22}
                    color="#fff"
                    style={styles.ctaIcon}
                  />
                  <Text style={styles.ctaText}>إرسال المستندات عبر واتساب</Text>
                </>
              )}
            </TouchableOpacity>

            <Text style={styles.helperText}>
              سنرسل رسالة جاهزة فيها رقم نشاطك ومعلوماتك. أرفقي المستندات في نفس
              المحادثة.
            </Text>

            {onSignOut ? (
              <TouchableOpacity
                onPress={onSignOut}
                style={styles.signOutLink}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              >
                <Text style={styles.signOutText}>تسجيل الخروج</Text>
              </TouchableOpacity>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function StepRow({ step, index }: { step: ActivationStep; index: number }) {
  const { iconName, iconColor, bgColor, textColor } = stepVisual(step.status);
  return (
    <View style={styles.stepRow}>
      <View style={[styles.stepIcon, { backgroundColor: bgColor }]}>
        <Ionicons name={iconName} size={16} color={iconColor} />
      </View>
      <Text style={styles.stepIndex}>{index}.</Text>
      <Text style={[styles.stepLabel, { color: textColor }]} numberOfLines={2}>
        {step.label}
      </Text>
    </View>
  );
}

function stepVisual(status: StepStatus): {
  iconName: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  bgColor: string;
  textColor: string;
} {
  switch (status) {
    case 'done':
      return {
        iconName: 'checkmark',
        iconColor: '#fff',
        bgColor: DesignSystem.colors.success,
        textColor: DesignSystem.colors.textPrimary,
      };
    case 'inProgress':
      return {
        iconName: 'hourglass-outline',
        iconColor: '#fff',
        bgColor: DesignSystem.colors.warning,
        textColor: DesignSystem.colors.textPrimary,
      };
    case 'locked':
    default:
      return {
        iconName: 'lock-closed-outline',
        iconColor: DesignSystem.colors.textTertiary,
        bgColor: DesignSystem.colors.borderLight,
        textColor: DesignSystem.colors.textTertiary,
      };
  }
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 10, 35, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: DesignSystem.borderRadius['3xl'],
    borderTopRightRadius: DesignSystem.borderRadius['3xl'],
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 32 : 20,
    maxHeight: '92%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 12,
  },
  handle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: DesignSystem.colors.borderMedium,
    marginBottom: 8,
  },
  scrollContent: {
    paddingHorizontal: DesignSystem.spacing.xl,
    paddingTop: DesignSystem.spacing.base,
    paddingBottom: DesignSystem.spacing.lg,
  },
  iconCircle: {
    alignSelf: 'center',
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: DesignSystem.colors.success,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: DesignSystem.spacing.base,
    shadowColor: DesignSystem.colors.success,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  title: {
    fontFamily: DesignSystem.typography.fontFamily.bold,
    fontSize: DesignSystem.typography.fontSize.xl,
    color: DesignSystem.colors.textPrimary,
    textAlign: 'center',
    marginBottom: DesignSystem.spacing.sm,
  },
  subtitle: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: DesignSystem.typography.fontSize.base,
    color: DesignSystem.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: DesignSystem.spacing.lg,
  },
  stepsCard: {
    backgroundColor: DesignSystem.colors.background,
    borderRadius: DesignSystem.borderRadius.xl,
    padding: DesignSystem.spacing.base,
    marginBottom: DesignSystem.spacing.lg,
    borderWidth: 1,
    borderColor: DesignSystem.colors.borderLight,
  },
  stepsTitle: {
    fontFamily: DesignSystem.typography.fontFamily.semiBold,
    fontSize: DesignSystem.typography.fontSize.md,
    color: DesignSystem.colors.textPrimary,
    marginBottom: DesignSystem.spacing.md,
    textAlign: 'right',
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: DesignSystem.spacing.sm,
    gap: DesignSystem.spacing.sm,
  },
  stepIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepIndex: {
    fontFamily: DesignSystem.typography.fontFamily.semiBold,
    fontSize: DesignSystem.typography.fontSize.base,
    color: DesignSystem.colors.textSecondary,
    minWidth: 18,
    textAlign: 'right',
  },
  stepLabel: {
    flex: 1,
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: DesignSystem.typography.fontSize.base,
    textAlign: 'right',
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#25D366',
    borderRadius: DesignSystem.borderRadius.xl,
    paddingVertical: 16,
    paddingHorizontal: DesignSystem.spacing.lg,
    gap: 10,
    shadowColor: '#25D366',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  ctaButtonDisabled: {
    opacity: 0.7,
  },
  ctaIcon: {
    marginLeft: 0,
  },
  ctaText: {
    fontFamily: DesignSystem.typography.fontFamily.bold,
    fontSize: DesignSystem.typography.fontSize.md,
    color: '#fff',
    textAlign: 'center',
  },
  helperText: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: DesignSystem.typography.fontSize.sm,
    color: DesignSystem.colors.textTertiary,
    textAlign: 'center',
    marginTop: DesignSystem.spacing.md,
  },
  signOutLink: {
    alignSelf: 'center',
    marginTop: DesignSystem.spacing.lg,
    paddingVertical: 6,
  },
  signOutText: {
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: DesignSystem.typography.fontSize.base,
    color: DesignSystem.colors.textSecondary,
    textDecorationLine: 'underline',
  },
});
