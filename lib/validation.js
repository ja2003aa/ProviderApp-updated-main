"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isWithinRanges = exports.isValidRanges = void 0;
const isValidRanges = (ranges) => {
    for (const r of ranges) {
        if (r.startMins >= r.endMins)
            return false;
        if (r.startMins < 0 || r.endMins > 24 * 60)
            return false;
    }
    const sorted = [...ranges].sort((a, b) => a.startMins - b.startMins);
    for (let i = 1; i < sorted.length; i++) {
        const prev = sorted[i - 1];
        const cur = sorted[i];
        if (cur.startMins < prev.endMins)
            return false; // overlap
    }
    return true;
};
exports.isValidRanges = isValidRanges;
const isWithinRanges = (minutes, ranges) => {
    return ranges.some(r => minutes >= r.startMins && minutes <= r.endMins);
};
exports.isWithinRanges = isWithinRanges;
