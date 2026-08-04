"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getMapProvider = getMapProvider;
const react_native_1 = require("react-native");
const react_native_maps_1 = require("react-native-maps");
const mapNative_1 = require("./mapNative");
/**
 * Google on Android and on iOS when AirGoogleMaps is in the Dev Client build.
 * Otherwise Apple Maps (undefined provider) when only AIRMap is linked.
 */
function getMapProvider() {
    if (react_native_1.Platform.OS === 'web' || !(0, mapNative_1.isMapViewNativeLinked)())
        return undefined;
    if (react_native_1.Platform.OS === 'android')
        return react_native_maps_1.PROVIDER_GOOGLE;
    if ((0, mapNative_1.isIosGoogleMapsLinked)())
        return react_native_maps_1.PROVIDER_GOOGLE;
    return undefined;
}
