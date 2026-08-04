"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CHAT_EXTRA_GUTTER = void 0;
exports.useChatScreenLayout = useChatScreenLayout;
const react_1 = require("react");
const react_native_safe_area_context_1 = require("react-native-safe-area-context");
exports.CHAT_EXTRA_GUTTER = 20;
function useChatScreenLayout() {
    const insets = (0, react_native_safe_area_context_1.useSafeAreaInsets)();
    return (0, react_1.useMemo)(() => {
        const paddingHorizontal = exports.CHAT_EXTRA_GUTTER + Math.max(insets.left, insets.right, 0);
        const paddingBottom = Math.max(insets.bottom, 12);
        return {
            insets,
            paddingHorizontal,
            paddingBottom,
            listContentStyle: {
                paddingTop: 12,
                paddingBottom: 16,
                flexGrow: 1,
            },
            headerStyle: {
                paddingHorizontal,
                paddingTop: 4,
                paddingBottom: 12,
            },
            composerStyle: {
                paddingHorizontal,
                paddingTop: 10,
                paddingBottom,
            },
            bannerStyle: {
                paddingHorizontal,
            },
        };
    }, [insets.bottom, insets.left, insets.right]);
}
