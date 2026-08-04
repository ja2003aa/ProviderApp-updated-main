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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AnimatedCard = AnimatedCard;
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
const react_native_reanimated_1 = __importStar(require("react-native-reanimated"));
const AnimatedPressable = react_native_reanimated_1.default.createAnimatedComponent(react_native_1.Pressable);
function AnimatedCard({ children, style, scaleTo = 0.90, // Made stronger (was 0.96) so it's very obvious
...rest }) {
    const scale = (0, react_native_reanimated_1.useSharedValue)(1);
    const animatedStyle = (0, react_native_reanimated_1.useAnimatedStyle)(() => {
        return {
            transform: [{ scale: scale.value }],
        };
    });
    const handlePressIn = (e) => {
        scale.value = (0, react_native_reanimated_1.withSpring)(scaleTo, {
            mass: 1,
            damping: 15,
            stiffness: 250,
        });
        if (rest.onPressIn)
            rest.onPressIn(e);
    };
    const handlePressOut = (e) => {
        scale.value = (0, react_native_reanimated_1.withSpring)(1, {
            mass: 1,
            damping: 12,
            stiffness: 250,
        });
        if (rest.onPressOut)
            rest.onPressOut(e);
    };
    return (<AnimatedPressable style={[style, animatedStyle]} onPressIn={handlePressIn} onPressOut={handlePressOut} {...rest}>
      {children}
    </AnimatedPressable>);
}
