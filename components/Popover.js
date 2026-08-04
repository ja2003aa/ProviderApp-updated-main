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
exports.default = Popover;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
function Popover({ visible, anchor, onRequestClose, width = 260, maxHeight = 360, inset = 8, children }) {
    const { left, top, side } = (0, react_1.useMemo)(() => {
        const W = react_native_1.Dimensions.get('window').width;
        const H = react_native_1.Dimensions.get('window').height;
        if (!anchor) {
            return { left: inset, top: inset, side: 'right' };
        }
        const rightSpace = W - (anchor.x + anchor.width);
        const leftSpace = anchor.x;
        // choose side to avoid overflow
        const side = rightSpace >= width + inset
            ? 'right'
            : (leftSpace >= width + inset ? 'left' : (rightSpace >= leftSpace ? 'right' : 'left'));
        // vertical clamping
        const idealTop = anchor.y; // align with top of cell; adjust if you want center alignment
        const maxTop = H - inset - maxHeight;
        const top = Math.max(inset, Math.min(idealTop, maxTop));
        // horizontal position on chosen side
        const left = side === 'right'
            ? Math.min(anchor.x + anchor.width + inset, W - inset - width)
            : Math.max(inset, anchor.x - inset - width);
        return { left, top, side };
    }, [anchor, width, maxHeight, inset]);
    return (<react_native_1.Modal visible={visible} transparent animationType="fade" onRequestClose={onRequestClose}>
      {/* Backdrop */}
      <react_native_1.Pressable style={react_native_1.StyleSheet.absoluteFill} onPress={onRequestClose}/>

      {/* Popover panel */}
      <react_native_1.View style={[styles.panel, { width, maxHeight, left, top }]}>
        {children}
      </react_native_1.View>

      {/* (Optional) little arrow – simple rectangle you can rotate / position per `side` */}
      {/* You can add a small triangle here if desired */}
    </react_native_1.Modal>);
}
const styles = react_native_1.StyleSheet.create({
    panel: {
        position: 'absolute',
        backgroundColor: '#fff',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#E5E7EB',
        padding: 12,
        shadowColor: '#000',
        shadowOpacity: 0.15,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
        elevation: 8,
    },
});
