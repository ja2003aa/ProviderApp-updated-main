"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = MapCenterPin;
const vector_icons_1 = require("@expo/vector-icons");
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
const ACCENT = '#9884b4';
/**
 * Fixed center pin overlay — works without native AIRMapMarker (Expo Go / partial native builds).
 */
function MapCenterPin() {
    return (<react_native_1.View style={styles.wrap} pointerEvents="none">
      <react_native_1.View style={styles.pin}>
        <react_native_1.View style={styles.circle}/>
        <react_native_1.View style={styles.tail}/>
      </react_native_1.View>
      <react_native_1.View style={styles.shadow}>
        <vector_icons_1.Ionicons name="ellipse" size={14} color="rgba(0,0,0,0.15)"/>
      </react_native_1.View>
    </react_native_1.View>);
}
const styles = react_native_1.StyleSheet.create({
    wrap: {
        ...react_native_1.StyleSheet.absoluteFillObject,
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10,
    },
    pin: {
        alignItems: 'center',
        marginBottom: 28,
    },
    circle: {
        width: 22,
        height: 22,
        borderRadius: 11,
        backgroundColor: ACCENT,
        borderWidth: 3,
        borderColor: '#fff',
    },
    tail: {
        width: 0,
        height: 0,
        borderLeftWidth: 6,
        borderRightWidth: 6,
        borderTopWidth: 10,
        borderLeftColor: 'transparent',
        borderRightColor: 'transparent',
        borderTopColor: ACCENT,
        marginTop: -2,
    },
    shadow: {
        position: 'absolute',
        bottom: '50%',
        marginBottom: 8,
        opacity: 0.6,
    },
});
