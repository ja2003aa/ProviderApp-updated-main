"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isMapViewNativeLinked = isMapViewNativeLinked;
exports.isIosGoogleMapsLinked = isIosGoogleMapsLinked;
exports.isIosAppleMapsLinked = isIosAppleMapsLinked;
exports.isMapMarkerNativeLinked = isMapMarkerNativeLinked;
const react_native_1 = require("react-native");
const IOS_MAP_VIEW_NAMES = ['AIRGoogleMap', 'AIRMap'];
const IOS_MARKER_NAMES = ['AIRGoogleMapMarker', 'AIRMapMarker'];
function hasNativeView(name) {
    try {
        return !!react_native_1.UIManager.hasViewManagerConfig(name);
    }
    catch {
        return false;
    }
}
/** Native map view (AIRMap or AIRGoogleMap) is registered in the current Dev Client binary. */
function isMapViewNativeLinked() {
    if (react_native_1.Platform.OS === 'web')
        return false;
    if (react_native_1.Platform.OS === 'android')
        return hasNativeView('AIRMap');
    return IOS_MAP_VIEW_NAMES.some(hasNativeView);
}
function isIosGoogleMapsLinked() {
    if (react_native_1.Platform.OS !== 'ios')
        return false;
    return hasNativeView('AIRGoogleMap');
}
function isIosAppleMapsLinked() {
    if (react_native_1.Platform.OS !== 'ios')
        return false;
    return hasNativeView('AIRMap');
}
function isMapMarkerNativeLinked() {
    if (react_native_1.Platform.OS === 'web')
        return false;
    if (react_native_1.Platform.OS === 'android')
        return hasNativeView('AIRMapMarker');
    if (isIosGoogleMapsLinked())
        return hasNativeView('AIRGoogleMapMarker');
    return hasNativeView('AIRMapMarker');
}
