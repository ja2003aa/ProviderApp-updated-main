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
exports.AnimatedSplashScreen = AnimatedSplashScreen;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const react_native_reanimated_1 = __importStar(require("react-native-reanimated"));
const react_native_svg_1 = __importStar(require("react-native-svg"));
const designSystem_1 = require("../utils/designSystem");
const LOGO_FADE_DURATION = 1200;
const HOLD_WHITE_DURATION = 300;
const SCREEN_FADE_DURATION = 900;
function AnimatedSplashScreen({ isAppReady, children, onAnimationComplete, }) {
    const [showSplash, setShowSplash] = (0, react_1.useState)(true);
    const logoOpacity = (0, react_native_reanimated_1.useSharedValue)(1);
    const logoScale = (0, react_native_reanimated_1.useSharedValue)(1.5);
    const screenOpacity = (0, react_native_reanimated_1.useSharedValue)(1);
    const finishSplash = () => {
        setShowSplash(false);
        onAnimationComplete?.();
    };
    (0, react_1.useEffect)(() => {
        if (!isAppReady)
            return;
        logoOpacity.value = (0, react_native_reanimated_1.withTiming)(0, {
            duration: LOGO_FADE_DURATION,
            easing: react_native_reanimated_1.Easing.in(react_native_reanimated_1.Easing.quad),
        });
        logoScale.value = (0, react_native_reanimated_1.withTiming)(2.5, {
            duration: LOGO_FADE_DURATION,
            easing: react_native_reanimated_1.Easing.in(react_native_reanimated_1.Easing.cubic),
        });
        screenOpacity.value = (0, react_native_reanimated_1.withDelay)(LOGO_FADE_DURATION + HOLD_WHITE_DURATION, (0, react_native_reanimated_1.withTiming)(0, {
            duration: SCREEN_FADE_DURATION,
            easing: react_native_reanimated_1.Easing.inOut(react_native_reanimated_1.Easing.quad),
        }, (finished) => {
            if (finished) {
                (0, react_native_reanimated_1.runOnJS)(finishSplash)();
            }
        }));
        const fallback = setTimeout(finishSplash, LOGO_FADE_DURATION + HOLD_WHITE_DURATION + SCREEN_FADE_DURATION + 80);
        return () => clearTimeout(fallback);
    }, [isAppReady]);
    const animatedLogoStyle = (0, react_native_reanimated_1.useAnimatedStyle)(() => ({
        opacity: logoOpacity.value,
        transform: [{ scale: logoScale.value }],
    }));
    const animatedScreenStyle = (0, react_native_reanimated_1.useAnimatedStyle)(() => ({
        opacity: screenOpacity.value,
    }));
    return (<react_native_1.View style={styles.root}>
      {/* المحتوى يبقى مركّباً للتنقّل، ويُفعَّل اللمس فقط بعد اختفاء الشعار */}
      <react_native_1.View style={styles.childrenFill} pointerEvents={showSplash ? 'none' : 'auto'} accessibilityElementsHidden={showSplash} importantForAccessibility={showSplash ? 'no-hide-descendants' : 'auto'}>
        {children}
      </react_native_1.View>

      {showSplash ? (<react_native_reanimated_1.default.View style={[styles.screen, animatedScreenStyle]} pointerEvents="auto">
          <react_native_reanimated_1.default.View style={animatedLogoStyle} pointerEvents="none">
            <react_native_svg_1.default width={200} height={200} viewBox="0 0 100 100">
              <react_native_svg_1.Path d="M 50 50 C 50 35, 35 25, 25 30 C 15 35, 20 50, 25 60 C 30 70, 45 70, 50 50 Z" fill="none" stroke={designSystem_1.DesignSystem.colors.primary} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
              <react_native_svg_1.Path d="M 50 50 C 65 50, 75 35, 70 25 C 65 15, 50 20, 40 25 C 30 30, 35 45, 50 50 Z" fill="none" stroke={designSystem_1.DesignSystem.colors.primary} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
              <react_native_svg_1.Path d="M 50 50 C 50 65, 65 75, 75 70 C 85 65, 80 50, 75 40 C 70 30, 55 30, 50 50 Z" fill="none" stroke={designSystem_1.DesignSystem.colors.primary} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
              <react_native_svg_1.Path d="M 50 50 C 35 50, 25 65, 30 75 C 35 85, 50 80, 60 75 C 70 70, 65 55, 50 50 Z" fill="none" stroke={designSystem_1.DesignSystem.colors.primary} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
            </react_native_svg_1.default>
          </react_native_reanimated_1.default.View>
        </react_native_reanimated_1.default.View>) : null}
    </react_native_1.View>);
}
const styles = react_native_1.StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: '#FFFFFF',
    },
    childrenFill: {
        flex: 1,
    },
    screen: {
        ...react_native_1.StyleSheet.absoluteFillObject,
        backgroundColor: '#FFFFFF',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 999,
        overflow: 'visible',
    },
});
