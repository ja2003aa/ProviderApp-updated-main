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
exports.AnimatedToggle = AnimatedToggle;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const vector_icons_1 = require("@expo/vector-icons");
const designSystem_1 = require("../../utils/designSystem");
const Haptics = __importStar(require("expo-haptics"));
function AnimatedToggle({ viewMode, onSetCalendarMode, onSetAppointmentsMode }) {
    const slideAnim = (0, react_1.useRef)(new react_native_1.Animated.Value(viewMode === 'calendar' ? 0 : 1)).current;
    const scaleAnim1 = (0, react_1.useRef)(new react_native_1.Animated.Value(1)).current;
    const scaleAnim2 = (0, react_1.useRef)(new react_native_1.Animated.Value(1)).current;
    (0, react_1.useEffect)(() => {
        react_native_1.Animated.spring(slideAnim, {
            toValue: viewMode === 'calendar' ? 0 : 1,
            useNativeDriver: true,
            friction: 8,
            tension: 60,
        }).start();
    }, [viewMode]);
    const slideX = slideAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [0, 40], // 38 width + 2 gap
    });
    const handlePressIn = (scaleAnim) => {
        react_native_1.Animated.spring(scaleAnim, {
            toValue: 0.85,
            useNativeDriver: true,
        }).start();
    };
    const handlePressOut = (scaleAnim) => {
        react_native_1.Animated.spring(scaleAnim, {
            toValue: 1,
            useNativeDriver: true,
            friction: 4,
            tension: 100,
        }).start();
    };
    return (<react_native_1.View style={styles.modeToggle}>
      {/* Sliding Active Pill Background */}
      <react_native_1.Animated.View style={[
            styles.activeIndicator,
            { transform: [{ translateX: slideX }] }
        ]}/>

      <react_native_1.Animated.View style={{ transform: [{ scale: scaleAnim1 }] }}>
        <react_native_1.Pressable style={styles.modeToggleSegment} onPressIn={() => handlePressIn(scaleAnim1)} onPressOut={() => handlePressOut(scaleAnim1)} onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onSetCalendarMode();
        }}>
          <vector_icons_1.Ionicons name={viewMode === 'calendar' ? 'calendar' : 'calendar-outline'} size={17} color={viewMode === 'calendar' ? designSystem_1.DesignSystem.colors.primary : designSystem_1.DesignSystem.colors.calendarSecondary}/>
        </react_native_1.Pressable>
      </react_native_1.Animated.View>

      <react_native_1.Animated.View style={{ transform: [{ scale: scaleAnim2 }] }}>
        <react_native_1.Pressable style={styles.modeToggleSegment} onPressIn={() => handlePressIn(scaleAnim2)} onPressOut={() => handlePressOut(scaleAnim2)} onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onSetAppointmentsMode();
        }}>
          <vector_icons_1.Ionicons name={viewMode === 'appointments' ? 'list' : 'list-outline'} size={17} color={viewMode === 'appointments' ? designSystem_1.DesignSystem.colors.primary : designSystem_1.DesignSystem.colors.calendarSecondary}/>
        </react_native_1.Pressable>
      </react_native_1.Animated.View>
    </react_native_1.View>);
}
const styles = react_native_1.StyleSheet.create({
    modeToggle: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        flexWrap: 'nowrap',
        backgroundColor: '#ffffff',
        height: 42,
        borderRadius: 21,
        padding: 3,
        gap: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
        position: 'relative',
    },
    activeIndicator: {
        position: 'absolute',
        top: 3,
        left: 3,
        width: 38,
        height: 36,
        backgroundColor: 'rgba(152, 132, 180, 0.15)',
        borderRadius: 18,
        zIndex: 0,
    },
    modeToggleSegment: {
        alignItems: 'center',
        justifyContent: 'center',
        width: 38,
        minHeight: 36,
        zIndex: 1,
    },
});
