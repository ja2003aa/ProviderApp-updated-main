"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Card = Card;
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
const designSystem_1 = require("../../utils/designSystem");
function Card({ children, variant = 'default', onPress, style, padding }) {
    const { colors, shadows, borderRadius, spacing } = designSystem_1.DesignSystem;
    const getVariantStyles = () => {
        if (variant === 'elevated') {
            return {
                ...shadows.md,
                backgroundColor: colors.surfaceElevated,
                borderWidth: 0,
            };
        }
        return {
            ...shadows.sm,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.borderLight,
        };
    };
    const cardStyle = {
        borderRadius: borderRadius.xl,
        padding: padding !== undefined ? padding : spacing.base,
        ...getVariantStyles(),
    };
    if (onPress) {
        return (<react_native_1.TouchableOpacity style={[cardStyle, style]} onPress={onPress} activeOpacity={0.7}>
        {children}
      </react_native_1.TouchableOpacity>);
    }
    return (<react_native_1.View style={[cardStyle, style]}>
      {children}
    </react_native_1.View>);
}
