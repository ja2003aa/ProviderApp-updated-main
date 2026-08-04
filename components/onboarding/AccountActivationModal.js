"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.AccountActivationModal = AccountActivationModal;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const vector_icons_1 = require("@expo/vector-icons");
const designSystem_1 = require("../../utils/designSystem");
const provider_stylist_auth_1 = require("../../lib/provider/provider-stylist-auth");
const support_1 = require("../../lib/config/support");
const STEPS = [
    { key: 'create', label: 'إنشاء حساب النشاط', status: 'done' },
    { key: 'verify', label: 'التحقق من المستندات', status: 'inProgress' },
    { key: 'activate', label: 'تفعيل الحساب', status: 'locked' },
    { key: 'setup', label: 'إعداد الصفحة', status: 'locked' },
    { key: 'publish', label: 'النشر للعملاء', status: 'locked' },
];
function AccountActivationModal({ visible, context, onSignOut }) {
    const [opening, setOpening] = (0, react_1.useState)(false);
    const supportPhone = (0, react_1.useMemo)(() => {
        const { whatsappNumber } = (0, support_1.getSupportConfig)();
        return (0, support_1.whatsappNumberToDigits)(whatsappNumber);
    }, []);
    const handleOpenWhatsApp = async () => {
        if (opening)
            return;
        setOpening(true);
        try {
            const message = (0, provider_stylist_auth_1.buildActivationWhatsappMessage)(context);
            const encoded = encodeURIComponent(message);
            const waUrl = `whatsapp://send?phone=${supportPhone}&text=${encoded}`;
            const webUrl = `https://wa.me/${supportPhone}?text=${encoded}`;
            let opened = false;
            try {
                const canOpenNative = await react_native_1.Linking.canOpenURL(waUrl);
                if (canOpenNative) {
                    await react_native_1.Linking.openURL(waUrl);
                    opened = true;
                }
            }
            catch {
                // Some platforms throw on canOpenURL for custom schemes — fall back to web URL.
            }
            if (!opened) {
                await react_native_1.Linking.openURL(webUrl);
                opened = true;
            }
            // Stamp Firestore even if the user backs out of WhatsApp — this records the intent.
            try {
                await (0, provider_stylist_auth_1.markStylistWhatsappOpened)(context.stylistId);
            }
            catch (err) {
                console.warn('Failed to stamp legal.whatsappOpenedAt', err);
            }
        }
        catch (err) {
            console.error('Open WhatsApp failed', err);
            react_native_1.Alert.alert('تعذّر فتح واتساب', 'تأكدي من تثبيت تطبيق واتساب أو من اتصالك بالإنترنت.', [{ text: 'حسناً' }]);
        }
        finally {
            setOpening(false);
        }
    };
    return (<react_native_1.Modal visible={visible} transparent animationType="slide" 
    // No close-on-back: the dashboard is gated until activation is in progress.
    onRequestClose={() => { }} statusBarTranslucent>
      <react_native_1.View style={styles.overlay}>
        <react_native_1.View style={styles.sheet}>
          <react_native_1.View style={styles.handle}/>

          <react_native_1.ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <react_native_1.View style={styles.iconCircle}>
              <vector_icons_1.Ionicons name="checkmark" size={32} color="#fff"/>
            </react_native_1.View>

            <react_native_1.Text style={styles.title}>تم إنشاء حساب نشاطك بنجاح</react_native_1.Text>

            <react_native_1.Text style={styles.subtitle}>
              حسابك ليس مفعلاً بعد ولن يكون نشاطك ظاهراً للعملاء حتى يتم تفعيله.
              {'\n'}
              الخطوة التالية: إرسال المستندات الرسمية عبر واتساب لمراجعتها.
            </react_native_1.Text>

            <react_native_1.View style={styles.stepsCard}>
              <react_native_1.Text style={styles.stepsTitle}>خطوات التفعيل</react_native_1.Text>
              {STEPS.map((step, idx) => (<StepRow key={step.key} step={step} index={idx + 1}/>))}
            </react_native_1.View>

            <react_native_1.TouchableOpacity style={[styles.ctaButton, opening && styles.ctaButtonDisabled]} onPress={handleOpenWhatsApp} activeOpacity={0.9} disabled={opening}>
              {opening ? (<react_native_1.ActivityIndicator color="#fff"/>) : (<>
                  <vector_icons_1.Ionicons name="logo-whatsapp" size={22} color="#fff" style={styles.ctaIcon}/>
                  <react_native_1.Text style={styles.ctaText}>إرسال المستندات عبر واتساب</react_native_1.Text>
                </>)}
            </react_native_1.TouchableOpacity>

            <react_native_1.Text style={styles.helperText}>
              سنرسل رسالة جاهزة فيها رقم نشاطك ومعلوماتك. أرفقي المستندات في نفس
              المحادثة.
            </react_native_1.Text>

            {onSignOut ? (<react_native_1.TouchableOpacity onPress={onSignOut} style={styles.signOutLink} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
                <react_native_1.Text style={styles.signOutText}>تسجيل الخروج</react_native_1.Text>
              </react_native_1.TouchableOpacity>) : null}
          </react_native_1.ScrollView>
        </react_native_1.View>
      </react_native_1.View>
    </react_native_1.Modal>);
}
function StepRow({ step, index }) {
    const { iconName, iconColor, bgColor, textColor } = stepVisual(step.status);
    return (<react_native_1.View style={styles.stepRow}>
      <react_native_1.View style={[styles.stepIcon, { backgroundColor: bgColor }]}>
        <vector_icons_1.Ionicons name={iconName} size={16} color={iconColor}/>
      </react_native_1.View>
      <react_native_1.Text style={styles.stepIndex}>{index}.</react_native_1.Text>
      <react_native_1.Text style={[styles.stepLabel, { color: textColor }]} numberOfLines={2}>
        {step.label}
      </react_native_1.Text>
    </react_native_1.View>);
}
function stepVisual(status) {
    switch (status) {
        case 'done':
            return {
                iconName: 'checkmark',
                iconColor: '#fff',
                bgColor: designSystem_1.DesignSystem.colors.success,
                textColor: designSystem_1.DesignSystem.colors.textPrimary,
            };
        case 'inProgress':
            return {
                iconName: 'hourglass-outline',
                iconColor: '#fff',
                bgColor: designSystem_1.DesignSystem.colors.warning,
                textColor: designSystem_1.DesignSystem.colors.textPrimary,
            };
        case 'locked':
        default:
            return {
                iconName: 'lock-closed-outline',
                iconColor: designSystem_1.DesignSystem.colors.textTertiary,
                bgColor: designSystem_1.DesignSystem.colors.borderLight,
                textColor: designSystem_1.DesignSystem.colors.textTertiary,
            };
    }
}
const styles = react_native_1.StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(15, 10, 35, 0.55)',
        justifyContent: 'flex-end',
    },
    sheet: {
        backgroundColor: '#fff',
        borderTopLeftRadius: designSystem_1.DesignSystem.borderRadius['3xl'],
        borderTopRightRadius: designSystem_1.DesignSystem.borderRadius['3xl'],
        paddingTop: 8,
        paddingBottom: react_native_1.Platform.OS === 'ios' ? 32 : 20,
        maxHeight: '92%',
        shadowColor: "#000000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 8,
    },
    handle: {
        alignSelf: 'center',
        width: 44,
        height: 5,
        borderRadius: 3,
        backgroundColor: designSystem_1.DesignSystem.colors.borderMedium,
        marginBottom: 8,
    },
    scrollContent: {
        paddingHorizontal: designSystem_1.DesignSystem.spacing.xl,
        paddingTop: designSystem_1.DesignSystem.spacing.base,
        paddingBottom: designSystem_1.DesignSystem.spacing.lg,
    },
    iconCircle: {
        alignSelf: 'center',
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: designSystem_1.DesignSystem.colors.success,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: designSystem_1.DesignSystem.spacing.base,
        shadowColor: "#000000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 8,
    },
    title: {
        fontFamily: designSystem_1.DesignSystem.typography.fontFamily.bold,
        fontSize: designSystem_1.DesignSystem.typography.fontSize.xl,
        color: designSystem_1.DesignSystem.colors.textPrimary,
        textAlign: 'center',
        marginBottom: designSystem_1.DesignSystem.spacing.sm,
    },
    subtitle: {
        fontFamily: designSystem_1.DesignSystem.typography.fontFamily.regular,
        fontSize: designSystem_1.DesignSystem.typography.fontSize.base,
        color: designSystem_1.DesignSystem.colors.textSecondary,
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: designSystem_1.DesignSystem.spacing.lg,
    },
    stepsCard: {
        backgroundColor: designSystem_1.DesignSystem.colors.surface,
        borderRadius: designSystem_1.DesignSystem.borderRadius.xl,
        padding: designSystem_1.DesignSystem.spacing.base,
        marginBottom: designSystem_1.DesignSystem.spacing.lg,
        borderWidth: 1,
        borderColor: designSystem_1.DesignSystem.colors.borderLight,
    },
    stepsTitle: {
        fontFamily: designSystem_1.DesignSystem.typography.fontFamily.semiBold,
        fontSize: designSystem_1.DesignSystem.typography.fontSize.md,
        color: designSystem_1.DesignSystem.colors.textPrimary,
        marginBottom: designSystem_1.DesignSystem.spacing.md,
        textAlign: 'right',
    },
    stepRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: designSystem_1.DesignSystem.spacing.sm,
        gap: designSystem_1.DesignSystem.spacing.sm,
    },
    stepIcon: {
        width: 28,
        height: 28,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
    },
    stepIndex: {
        fontFamily: designSystem_1.DesignSystem.typography.fontFamily.semiBold,
        fontSize: designSystem_1.DesignSystem.typography.fontSize.base,
        color: designSystem_1.DesignSystem.colors.textSecondary,
        minWidth: 18,
        textAlign: 'right',
    },
    stepLabel: {
        flex: 1,
        fontFamily: designSystem_1.DesignSystem.typography.fontFamily.medium,
        fontSize: designSystem_1.DesignSystem.typography.fontSize.base,
        textAlign: 'right',
    },
    ctaButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#25D366',
        borderRadius: designSystem_1.DesignSystem.borderRadius.xl,
        paddingVertical: 16,
        paddingHorizontal: designSystem_1.DesignSystem.spacing.lg,
        gap: 10,
        shadowColor: "#000000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 8,
    },
    ctaButtonDisabled: {
        opacity: 0.7,
    },
    ctaIcon: {
        marginLeft: 0,
    },
    ctaText: {
        fontFamily: designSystem_1.DesignSystem.typography.fontFamily.bold,
        fontSize: designSystem_1.DesignSystem.typography.fontSize.md,
        color: '#fff',
        textAlign: 'center',
    },
    helperText: {
        fontFamily: designSystem_1.DesignSystem.typography.fontFamily.regular,
        fontSize: designSystem_1.DesignSystem.typography.fontSize.sm,
        color: designSystem_1.DesignSystem.colors.textTertiary,
        textAlign: 'center',
        marginTop: designSystem_1.DesignSystem.spacing.md,
    },
    signOutLink: {
        alignSelf: 'center',
        marginTop: designSystem_1.DesignSystem.spacing.lg,
        paddingVertical: 6,
    },
    signOutText: {
        fontFamily: designSystem_1.DesignSystem.typography.fontFamily.medium,
        fontSize: designSystem_1.DesignSystem.typography.fontSize.base,
        color: designSystem_1.DesignSystem.colors.textSecondary,
        textDecorationLine: 'underline',
    },
});
