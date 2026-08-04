"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RIYADH_TZ = void 0;
exports.parseAmPmTimeToMinutes = parseAmPmTimeToMinutes;
exports.RIYADH_TZ = 'Asia/Riyadh';
function parseAmPmTimeToMinutes(timeStr) {
    if (!timeStr || typeof timeStr !== 'string')
        return null;
    const t = timeStr.trim();
    const m12 = t.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (m12) {
        let h = parseInt(m12[1], 10);
        const min = parseInt(m12[2], 10);
        const ap = m12[3].toUpperCase();
        if (ap === 'PM' && h !== 12)
            h += 12;
        if (ap === 'AM' && h === 12)
            h = 0;
        if (h > 23 || min > 59)
            return null;
        return h * 60 + min;
    }
    const m24 = t.match(/^(\d{1,2}):(\d{2})$/);
    if (m24) {
        const h = parseInt(m24[1], 10);
        const min = parseInt(m24[2], 10);
        if (h > 23 || min > 59)
            return null;
        return h * 60 + min;
    }
    return null;
}
