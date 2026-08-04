"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Button = Button;
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
const vector_icons_1 = require("@expo/vector-icons");
const designSystem_1 = require("../../utils/designSystem");
function Button({ title, onPress, variant = 'primary', size = 'md', disabled = false, loading = false, icon, iconPosition = 'right', fullWidth = false, style, textStyle, }) {
    const { colors, typography, buttonSizes, shadows, borderRadius } = designSystem_1.DesignSystem;
    const sizeConfig = buttonSizes[size];
    const getVariantStyles = () => {
        switch (variant) {
            case 'primary':
                return {
                    backgroundColor: colors.primary,
                    borderWidth: 0,
                };
            case 'secondary':
                return {
                    backgroundColor: colors.primaryLight,
                    borderWidth: 0,
                };
            case 'outline':
                return {
                    backgroundColor: 'transparent',
                    borderWidth: 1,
                    borderColor: colors.primary,
                };
            case 'ghost':
                return {
                    backgroundColor: 'transparent',
                    borderWidth: 0,
                };
            default:
                return {};
        }
    };
    const getTextColor = () => {
        switch (variant) {
            case 'primary':
            case 'secondary':
                return colors.white;
            case 'outline':
            case 'ghost':
                return colors.primary;
            default:
                return colors.white;
        }
    };
    const getShadowStyle = () => {
        if (variant === 'primary' && !disabled && !loading) {
            return shadows.purple;
        }
        return {};
    };
    return (<react_native_1.TouchableOpacity style={[
            styles.button,
            {
                paddingVertical: sizeConfig.paddingVertical,
                paddingHorizontal: sizeConfig.paddingHorizontal,
                borderRadius: sizeConfig.borderRadius,
                width: fullWidth ? '100%' : 'auto',
                opacity: disabled || loading ? 0.6 : 1,
            },
            getVariantStyles(),
            getShadowStyle(),
            style,
        ]} onPress={onPress} disabled={disabled || loading} activeOpacity={0.8}>
      {loading ? (<react_native_1.ActivityIndicator size="small" color={getTextColor()}/>) : (<react_native_1.View style={styles.content}>
          {icon && iconPosition === 'left' && (<vector_icons_1.Ionicons name={icon} size={sizeConfig.fontSize + 2} color={getTextColor()} style={styles.iconLeft}/>)}
          <react_native_1.Text style={[
                styles.text,
                {
                    fontSize: sizeConfig.fontSize,
                    fontFamily: typography.fontFamily.semiBold,
                    color: getTextColor(),
                },
                textStyle,
            ]}>
            {title}
          </react_native_1.Text>
          {icon && iconPosition === 'right' && (<vector_icons_1.Ionicons name={icon} size={sizeConfig.fontSize + 2} color={getTextColor()} style={styles.iconRight}/>)}
        </react_native_1.View>)}
    </react_native_1.TouchableOpacity>);
}
const styles = react_native_1.StyleSheet.create({
    button: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 44,
    },
    content: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
    },
    text: {
        textAlign: 'center',
    },
    iconLeft: {
        marginRight: 8,
    },
    iconRight: {
        marginLeft: 8,
    },
});
