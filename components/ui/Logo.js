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
exports.Logo = Logo;
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
const react_native_svg_1 = __importStar(require("react-native-svg"));
const designSystem_1 = require("../../utils/designSystem");
function Logo({ size = 32, color, showText = false, style }) {
    const logoColor = color || designSystem_1.DesignSystem.colors.primary;
    const strokeWidth = size / 20;
    return (<react_native_1.View style={[styles.container, style]}>
      <react_native_svg_1.default width={size} height={size} viewBox="0 0 100 100">
        <react_native_svg_1.Path d="M 50 50 
          C 50 35, 35 25, 25 30
          C 15 35, 20 50, 25 60
          C 30 70, 45 70, 50 50 Z" fill="none" stroke={logoColor} strokeWidth={strokeWidth * 3} strokeLinecap="round" strokeLinejoin="round"/>
        <react_native_svg_1.Path d="M 50 50 
          C 65 50, 75 35, 70 25
          C 65 15, 50 20, 40 25
          C 30 30, 35 45, 50 50 Z" fill="none" stroke={logoColor} strokeWidth={strokeWidth * 3} strokeLinecap="round" strokeLinejoin="round"/>
        <react_native_svg_1.Path d="M 50 50 
          C 50 65, 65 75, 75 70
          C 85 65, 80 50, 75 40
          C 70 30, 55 30, 50 50 Z" fill="none" stroke={logoColor} strokeWidth={strokeWidth * 3} strokeLinecap="round" strokeLinejoin="round"/>
        <react_native_svg_1.Path d="M 50 50 
          C 35 50, 25 65, 30 75
          C 35 85, 50 80, 60 75
          C 70 70, 65 55, 50 50 Z" fill="none" stroke={logoColor} strokeWidth={strokeWidth * 3} strokeLinecap="round" strokeLinejoin="round"/>
      </react_native_svg_1.default>
    </react_native_1.View>);
}
const styles = react_native_1.StyleSheet.create({
    container: {
        alignItems: 'center',
        justifyContent: 'center',
    },
});
