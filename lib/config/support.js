"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getSupportConfig = getSupportConfig;
exports.whatsappNumberToDigits = whatsappNumberToDigits;
const expo_constants_1 = __importDefault(require("expo-constants"));
const DEFAULT_SUPPORT = {
    // Saudi Arabia E.164 placeholder; replace via app.json `extra.support.whatsappNumber`.
    whatsappNumber: '+966500000000',
};
function readExtraSupport() {
    const extra = expo_constants_1.default.expoConfig?.extra ||
        expo_constants_1.default.manifest?.extra;
    return extra?.support;
}
function getSupportConfig() {
    const fromExtra = readExtraSupport();
    return {
        whatsappNumber: fromExtra?.whatsappNumber && fromExtra.whatsappNumber.trim().length > 0
            ? fromExtra.whatsappNumber
            : DEFAULT_SUPPORT.whatsappNumber,
    };
}
/**
 * Strip any non-digit characters. WhatsApp deep links (`https://wa.me/<digits>`)
 * require digits only — no leading `+`, no spaces, no dashes.
 */
function whatsappNumberToDigits(raw) {
    return raw.replace(/\D+/g, '');
}
