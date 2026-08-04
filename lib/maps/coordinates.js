"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isValidCoordinate = isValidCoordinate;
exports.regionFromCoordinate = regionFromCoordinate;
function isValidCoordinate(coord) {
    return (coord != null &&
        typeof coord === 'object' &&
        typeof coord.latitude === 'number' &&
        typeof coord.longitude === 'number' &&
        Number.isFinite(coord.latitude) &&
        Number.isFinite(coord.longitude) &&
        Math.abs(coord.latitude) <= 90 &&
        Math.abs(coord.longitude) <= 180);
}
function regionFromCoordinate(coord, delta = { latitudeDelta: 0.01, longitudeDelta: 0.01 }) {
    if (!isValidCoordinate(coord))
        return null;
    return {
        latitude: coord.latitude,
        longitude: coord.longitude,
        latitudeDelta: delta.latitudeDelta,
        longitudeDelta: delta.longitudeDelta,
    };
}
