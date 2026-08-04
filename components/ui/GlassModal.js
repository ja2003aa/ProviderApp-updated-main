"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.GlassModal = GlassModal;
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
const expo_blur_1 = require("expo-blur");
const expo_linear_gradient_1 = require("expo-linear-gradient");
const designSystem_1 = require("../../utils/designSystem");
/**
 * GlassModal - نافذة زجاجية بتأثير glassmorphism احترافي عالي الجودة
 *
 * يستخدم:
 * - BlurView عالي الشدة لتأثير ضبابي قوي وواضح
 * - LinearGradient متعدد الطبقات لتدرجات لونية احترافية
 * - حدود متعددة الطبقات مع highlights
 * - ظلال متعددة ومتقنة
 */
function GlassModal({ visible, onClose, children, style }) {
    return (<react_native_1.Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <react_native_1.TouchableWithoutFeedback onPress={onClose}>
        <react_native_1.View style={styles.overlay}>
          <react_native_1.TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
            <react_native_1.View style={[styles.modalContainer, style]}>
              {/* BlurView - شفافية عالية لإظهار الخلفية */}
              <expo_blur_1.BlurView intensity={react_native_1.Platform.OS === 'ios' ? 20 : 15} tint="light" style={styles.blurView}>
                {/* طبقة تدرج رئيسية - شفافية عالية جداً لإظهار الخلفية */}
                <expo_linear_gradient_1.LinearGradient colors={[
            'rgba(255, 255, 255, 0.05)',
            'rgba(255, 255, 255, 0.03)',
            'rgba(255, 255, 255, 0.04)',
        ]} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={styles.gradientLayer}/>
                
                {/* طبقة highlight علوية للتأثير الزجاجي - شفافية عالية */}
                <expo_linear_gradient_1.LinearGradient colors={[
            'rgba(255, 255, 255, 0.08)',
            'rgba(255, 255, 255, 0.0)',
        ]} start={{ x: 0, y: 0 }} end={{ x: 0, y: 0.3 }} style={styles.highlightLayer}/>
                
                {/* حدود خارجية قوية */}
                <react_native_1.View style={styles.outerBorder}/>
                
                {/* حدود داخلية ناعمة */}
                <react_native_1.View style={styles.innerBorder}/>
                
                {/* المحتوى */}
                <react_native_1.View style={styles.contentWrapper}>
                  {children}
                </react_native_1.View>
              </expo_blur_1.BlurView>
            </react_native_1.View>
          </react_native_1.TouchableWithoutFeedback>
        </react_native_1.View>
      </react_native_1.TouchableWithoutFeedback>
    </react_native_1.Modal>);
}
const styles = react_native_1.StyleSheet.create({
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
        borderRadius: designSystem_1.DesignSystem.borderRadius['3xl'],
        overflow: 'hidden',
        // ظل خارجي قوي ومتعدد الطبقات
        shadowColor: "#000000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 8,
    },
    blurView: {
        width: '100%',
        height: '100%',
        borderRadius: designSystem_1.DesignSystem.borderRadius['3xl'],
        overflow: 'hidden',
    },
    gradientLayer: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        borderRadius: designSystem_1.DesignSystem.borderRadius['3xl'],
    },
    highlightLayer: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: '30%',
        borderRadius: designSystem_1.DesignSystem.borderRadius['3xl'],
        borderTopLeftRadius: designSystem_1.DesignSystem.borderRadius['3xl'],
        borderTopRightRadius: designSystem_1.DesignSystem.borderRadius['3xl'],
    },
    outerBorder: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        borderRadius: designSystem_1.DesignSystem.borderRadius['3xl'],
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
        borderRadius: designSystem_1.DesignSystem.borderRadius['3xl'] - 2,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.4)', // حدود داخلية ناعمة
        // highlight داخلي
        shadowColor: '#fff',
        shadowOffset: { width: 0, height: -1 },
        shadowOpacity: 0.2,
        shadowRadius: 2,
    },
    contentWrapper: {
        padding: designSystem_1.DesignSystem.spacing.xl,
        backgroundColor: 'transparent',
        zIndex: 10,
        flexShrink: 1, // لا يملىء الارتفاع بالكامل، يقلل الفراغ أسفل المحتوى
        alignSelf: 'stretch',
    },
});
