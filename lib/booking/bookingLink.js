"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getBookingWebBaseUrl = getBookingWebBaseUrl;
exports.getStylistBookingUrl = getStylistBookingUrl;
const expo_constants_1 = __importDefault(require("expo-constants"));
const DEFAULT_BOOKING_BASE = 'https://book.zaina-app.com';
function getBookingWebBaseUrl() {
    const fromExtra = expo_constants_1.default.expoConfig?.extra?.bookingWebBaseUrl;
    if (fromExtra?.trim()) {
        return fromExtra.trim().replace(/\/$/, '');
    }
    return DEFAULT_BOOKING_BASE;
}
function getStylistBookingUrl(stylistId) {
    return `${getBookingWebBaseUrl()}/${stylistId}`;
}
