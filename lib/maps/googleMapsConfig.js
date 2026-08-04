"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getGoogleMapsApiKey = getGoogleMapsApiKey;
exports.hasGoogleMapsApiKey = hasGoogleMapsApiKey;
function getGoogleMapsApiKey() {
    const key = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
    return typeof key === 'string' ? key.trim() : '';
}
function hasGoogleMapsApiKey() {
    return getGoogleMapsApiKey().length > 0;
}
