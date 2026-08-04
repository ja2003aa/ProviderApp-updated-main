import React, { useCallback, useEffect, useRef } from 'react';
import { View, StyleSheet, Modal, Pressable, ViewStyle, Platform } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DesignSystem } from '../../utils/designSystem';

interface GlassModalProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  style?: ViewStyle;
  contentPadding?: number;
  /** طبقة بيضاء إضافية فوق الزجاج — أعلى = أقل شفافية (0–1) */
  frostOpacity?: number;
}

const OVERLAY_CLOSE_DELAY_MS = 320;

/**
 * GlassModal - نافذة زجاجية بتأثير glassmorphism احترافي عالي الجودة
 */
export function GlassModal({
  visible,
  onClose,
  children,
  style,
  contentPadding = DesignSystem.spacing.lg,
  frostOpacity = 0,
}: GlassModalProps) {
  const insets = useSafeAreaInsets();
  const canCloseFromOverlay = useRef(false);

  useEffect(() => {
    if (!visible) {
      canCloseFromOverlay.current = false;
      return;
    }

    canCloseFromOverlay.current = false;
    const timer = setTimeout(() => {
      canCloseFromOverlay.current = true;
    }, OVERLAY_CLOSE_DELAY_MS);

    return () => clearTimeout(timer);
  }, [visible]);

  const handleOverlayPress = useCallback(() => {
    if (!canCloseFromOverlay.current) return;
    onClose();
  }, [onClose]);

  const blurIntensity = frostOpacity > 0
    ? (Platform.OS === 'ios' ? 28 : 22)
    : (Platform.OS === 'ios' ? 20 : 15);

  const gradientColors = frostOpacity > 0
    ? [
        `rgba(255, 255, 255, ${0.22 + frostOpacity * 0.35})`,
        `rgba(255, 255, 255, ${0.18 + frostOpacity * 0.35})`,
        `rgba(255, 255, 255, ${0.20 + frostOpacity * 0.35})`,
      ] as const
    : ([
        'rgba(255, 255, 255, 0.05)',
        'rgba(255, 255, 255, 0.03)',
        'rgba(255, 255, 255, 0.04)',
      ] as const);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.overlay,
          {
            paddingTop: Math.max(insets.top, 12),
            paddingBottom: Math.max(insets.bottom, 12),
          },
        ]}
      >
        <Pressable style={styles.backdrop} onPress={handleOverlayPress} />
        <View style={[styles.modalContainer, style]} pointerEvents="box-none">
          <BlurView
            intensity={blurIntensity}
            tint="light"
            style={styles.blurView}
          >
            <LinearGradient
              colors={gradientColors}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={styles.gradientLayer}
            />

            {frostOpacity > 0 ? (
              <View
                style={[
                  styles.frostLayer,
                  { backgroundColor: `rgba(255, 255, 255, ${frostOpacity})` },
                ]}
              />
            ) : null}

            <LinearGradient
              colors={
                frostOpacity > 0
                  ? ['rgba(255, 255, 255, 0.18)', 'rgba(255, 255, 255, 0.0)']
                  : ['rgba(255, 255, 255, 0.08)', 'rgba(255, 255, 255, 0.0)']
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 0.3 }}
              style={styles.highlightLayer}
            />

            <View style={styles.outerBorder} />
            <View style={styles.innerBorder} />

            <View style={[styles.contentWrapper, { padding: contentPadding }]}>
              {children}
            </View>
          </BlurView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  modalContainer: {
    width: '90%',
    maxWidth: 500,
    maxHeight: '100%',
    flexShrink: 1,
    alignSelf: 'center',
    borderRadius: DesignSystem.borderRadius['3xl'],
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  blurView: {
    width: '100%',
    maxHeight: '100%',
    flexShrink: 1,
    borderRadius: DesignSystem.borderRadius['3xl'],
    overflow: 'hidden',
  },
  gradientLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: DesignSystem.borderRadius['3xl'],
  },
  frostLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: DesignSystem.borderRadius['3xl'],
  },
  highlightLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '30%',
    borderRadius: DesignSystem.borderRadius['3xl'],
    borderTopLeftRadius: DesignSystem.borderRadius['3xl'],
    borderTopRightRadius: DesignSystem.borderRadius['3xl'],
  },
  outerBorder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: DesignSystem.borderRadius['3xl'],
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.7)',
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  innerBorder: {
    position: 'absolute',
    top: 2,
    left: 2,
    right: 2,
    bottom: 2,
    borderRadius: DesignSystem.borderRadius['3xl'] - 2,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: -1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  contentWrapper: {
    backgroundColor: 'transparent',
    zIndex: 10,
    flexShrink: 1,
    minHeight: 0,
    alignSelf: 'stretch',
  },
});
