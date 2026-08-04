"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPresetRange = getPresetRange;
const toStartOfDay = (d) => {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x;
};
const toEndOfDay = (d) => {
    const x = new Date(d);
    x.setHours(23, 59, 59, 999);
    return x;
};
function getPresetRange(key) {
    const now = new Date();
    const todayStart = toStartOfDay(now);
    const todayEnd = toEndOfDay(now);
    if (key === 'LAST_7D') {
        const start = new Date(todayStart);
        start.setDate(start.getDate() - 6); // includes today → 7 days
        return { range: { start: start.getTime(), end: todayEnd.getTime() }, preset: key };
    }
    if (key === 'LAST_30D') {
        const start = new Date(todayStart);
        start.setDate(start.getDate() - 29);
        return { range: { start: start.getTime(), end: todayEnd.getTime() }, preset: key };
    }
    if (key === 'THIS_MONTH') {
        const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
        const end = toEndOfDay(now);
        return { range: { start: start.getTime(), end: end.getTime() }, preset: key };
    }
    // CUSTOM is set by UI
    return { range: { start: todayStart.getTime(), end: todayEnd.getTime() }, preset: 'CUSTOM' };
}
