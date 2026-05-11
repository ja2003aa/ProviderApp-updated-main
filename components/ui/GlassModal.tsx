import React from 'react';
import { View, StyleSheet, Modal, TouchableWithoutFeedback, ViewStyle, Platform } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { DesignSystem } from '../../utils/designSystem';

interface GlassModalProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  style?: ViewStyle;
}

/**
 * GlassModal - نافذة زجاجية بتأثير glassmorphism احترافي عالي الجودة
 * 
 * يستخدم:
 * - BlurView عالي الشدة لتأثير ضبابي قوي وواضح
 * - LinearGradient متعدد الطبقات لتدرجات لونية احترافية
 * - حدود متعددة الطبقات مع highlights
 * - ظلال متعددة ومتقنة
 */
export function GlassModal({ visible, onClose, children, style }: GlassModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
            <View style={[styles.modalContainer, style]}>
              {/* BlurView - شفافية عالية لإظهار الخلفية */}
              <BlurView
                intensity={Platform.OS === 'ios' ? 20 : 15}
                tint="light"
                style={styles.blurView}
              >
                {/* طبقة تدرج رئيسية - شفافية عالية جداً لإظهار الخلفية */}
                <LinearGradient
                  colors={[
                    'rgba(255, 255, 255, 0.05)',
                    'rgba(255, 255, 255, 0.03)',
                    'rgba(255, 255, 255, 0.04)',
                  ]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0, y: 1 }}
                  style={styles.gradientLayer}
                />
                
                {/* طبقة highlight علوية للتأثير الزجاجي - شفافية عالية */}
                <LinearGradient
                  colors={[
                    'rgba(255, 255, 255, 0.08)',
                    'rgba(255, 255, 255, 0.0)',
                  ]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0, y: 0.3 }}
                  style={styles.highlightLayer}
                />
                
                {/* حدود خارجية قوية */}
                <View style={styles.outerBorder} />
                
                {/* حدود داخلية ناعمة */}
                <View style={styles.innerBorder} />
                
                {/* المحتوى */}
                <View style={styles.contentWrapper}>
                  {children}
                </View>
              </BlurView>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent', // خلفية شفافة تماماً
  },
  modalContainer: {
    width: '90%',
    maxWidth: 500,
    maxHeight: '85%',
    borderRadius: DesignSystem.borderRadius['3xl'],
    overflow: 'hidden',
    // ظل خارجي قوي ومتعدد الطبقات
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.3,
    shadowRadius: 40,
    elevation: 20,
  },
  blurView: {
    width: '100%',
    height: '100%',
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
    borderColor: 'rgba(255, 255, 255, 0.7)', // حدود خارجية قوية وواضحة
    // ظل خارجي للحدود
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
    borderColor: 'rgba(255, 255, 255, 0.4)', // حدود داخلية ناعمة
    // highlight داخلي
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: -1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  contentWrapper: {
    padding: DesignSystem.spacing.xl,
    backgroundColor: 'transparent',
    zIndex: 10,
    flexShrink: 1, // لا يملىء الارتفاع بالكامل، يقلل الفراغ أسفل المحتوى
    alignSelf: 'stretch',
  },
});
