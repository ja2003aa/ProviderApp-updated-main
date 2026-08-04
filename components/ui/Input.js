"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Input = Input;
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
const vector_icons_1 = require("@expo/vector-icons");
const designSystem_1 = require("../../utils/designSystem");
function Input({ label, error, icon, containerStyle, inputStyle, ...textInputProps }) {
    const { colors, typography, spacing, borderRadius } = designSystem_1.DesignSystem;
    return (<react_native_1.View style={[styles.container, containerStyle]}>
      {label && (<react_native_1.Text style={styles.label}>{label}</react_native_1.Text>)}
      <react_native_1.View style={[
            styles.inputContainer,
            error && styles.inputContainerError,
        ]}>
        {icon && (<vector_icons_1.Ionicons name={icon} size={20} color={colors.textSecondary} style={styles.icon}/>)}
        <react_native_1.TextInput style={[
            styles.input,
            icon && styles.inputWithIcon,
            inputStyle,
        ]} placeholderTextColor={colors.textTertiary} {...textInputProps}/>
      </react_native_1.View>
      {error && (<react_native_1.Text style={styles.error}>{error}</react_native_1.Text>)}
    </react_native_1.View>);
}
const styles = react_native_1.StyleSheet.create({
    container: {
        marginBottom: designSystem_1.DesignSystem.spacing.base,
    },
    label: {
        fontFamily: designSystem_1.DesignSystem.typography.fontFamily.semiBold,
        fontSize: designSystem_1.DesignSystem.typography.fontSize.sm,
        color: designSystem_1.DesignSystem.colors.textSecondary,
        marginBottom: designSystem_1.DesignSystem.spacing.sm,
        textAlign: 'right',
    },
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: designSystem_1.DesignSystem.colors.borderMedium,
        borderRadius: designSystem_1.DesignSystem.borderRadius.md,
        backgroundColor: designSystem_1.DesignSystem.colors.backgroundLight,
        paddingHorizontal: designSystem_1.DesignSystem.spacing.md,
        paddingVertical: designSystem_1.DesignSystem.spacing.sm,
    },
    inputContainerError: {
        borderColor: designSystem_1.DesignSystem.colors.error,
    },
    input: {
        flex: 1,
        fontFamily: designSystem_1.DesignSystem.typography.fontFamily.medium,
        fontSize: designSystem_1.DesignSystem.typography.fontSize.base,
        color: designSystem_1.DesignSystem.colors.textPrimary,
        textAlign: 'right',
        padding: 0,
    },
    inputWithIcon: {
        marginRight: designSystem_1.DesignSystem.spacing.sm,
    },
    icon: {
        marginLeft: designSystem_1.DesignSystem.spacing.sm,
    },
    error: {
        fontFamily: designSystem_1.DesignSystem.typography.fontFamily.regular,
        fontSize: designSystem_1.DesignSystem.typography.fontSize.sm,
        color: designSystem_1.DesignSystem.colors.error,
        marginTop: designSystem_1.DesignSystem.spacing.xs,
        textAlign: 'right',
    },
});
