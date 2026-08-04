"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeArabicDigits = normalizeArabicDigits;
exports.sanitizeDecimalPriceInput = sanitizeDecimalPriceInput;
exports.withArabicDigitNormalization = withArabicDigitNormalization;
function normalizeArabicDigits(value) {
    const ar = "٠١٢٣٤٥٦٧٨٩";
    return value.replace(/[٠-٩]/g, (d) => String(ar.indexOf(d)));
}
function sanitizeDecimalPriceInput(value) {
    let text = normalizeArabicDigits(value).replace(/،/g, ".").replace(/,/g, ".");
    text = text.replace(/[^\d.]/g, "");
    const dot = text.indexOf(".");
    if (dot !== -1) {
        text = text.slice(0, dot + 1) + text.slice(dot + 1).replace(/\./g, "");
    }
    return text;
}
function withArabicDigitNormalization(setter) {
    return (text) => setter(normalizeArabicDigits(text));
}
