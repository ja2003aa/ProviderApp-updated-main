"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppHeader = AppHeader;
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
const react_native_safe_area_context_1 = require("react-native-safe-area-context");
const designSystem_1 = require("../../utils/designSystem");
/**
 * AppHeader — شريط علوي رفيع تحت شريط الحالة فقط (بدون شعار أو صف إضافي).
 */
function AppHeader({ backgroundColor = designSystem_1.DesignSystem.colors.screenGrouped, }) {
    const insets = (0, react_native_safe_area_context_1.useSafeAreaInsets)();
    return (<react_native_1.View style={[styles.statusBarFill, { height: Math.max(insets.top, 0), backgroundColor }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"/>);
}
const styles = react_native_1.StyleSheet.create({
    statusBarFill: {
        width: '100%',
    },
});
