"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dayKeyFromDate = exports.toLocalISODate = exports.toMinutes = exports.fromMinutes = exports.DAY_KEYS = void 0;
exports.DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const fromMinutes = (minutesAfterMidnight) => {
    const date = new Date();
    const hours = Math.floor(minutesAfterMidnight / 60);
    const minutes = minutesAfterMidnight % 60;
    date.setHours(hours, minutes, 0, 0);
    return date;
};
exports.fromMinutes = fromMinutes;
const toMinutes = (date) => {
    return date.getHours() * 60 + date.getMinutes();
};
exports.toMinutes = toMinutes;
const toLocalISODate = (date) => {
    const y = date.getFullYear();
    const m = `${date.getMonth() + 1}`.padStart(2, '0');
    const d = `${date.getDate()}`.padStart(2, '0');
    return `${y}-${m}-${d}`;
};
exports.toLocalISODate = toLocalISODate;
const dayKeyFromDate = (date) => {
    const dayIndex = date.getDay(); // 0 (Sun) - 6 (Sat)
    return exports.DAY_KEYS[dayIndex];
};
exports.dayKeyFromDate = dayKeyFromDate;
