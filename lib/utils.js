"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toEnglishDigits = void 0;
const toEnglishDigits = (str) => {
    if (typeof str !== 'string')
        return str;
    return str.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString());
};
exports.toEnglishDigits = toEnglishDigits;
