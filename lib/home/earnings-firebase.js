"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getTodayEarnings = getTodayEarnings;
exports.getWeeklyEarnings = getWeeklyEarnings;
const date_fns_1 = require("date-fns");
const firebase_1 = require("../sales/firebase");
function toDateKey(d) {
    return (0, date_fns_1.format)(d, 'yyyy-MM-dd');
}
/** Today vs yesterday totals from Firestore `orders`. */
async function getTodayEarnings() {
    const now = new Date();
    const start = (0, date_fns_1.subDays)(now, 2);
    start.setHours(0, 0, 0, 0);
    const daily = await firebase_1.salesFirebaseApi.getDailySales('custom', start, now);
    return {
        today: daily[toDateKey(now)] ?? 0,
        yesterday: daily[toDateKey((0, date_fns_1.subDays)(now, 1))] ?? 0,
    };
}
/** Sun–Sat totals for current and previous week from Firestore `orders`. */
async function getWeeklyEarnings() {
    const now = new Date();
    const thisStart = (0, date_fns_1.startOfWeek)(now, { weekStartsOn: 0 });
    const thisEnd = (0, date_fns_1.endOfWeek)(now, { weekStartsOn: 0 });
    const lastStart = (0, date_fns_1.subDays)(thisStart, 7);
    const lastEnd = (0, date_fns_1.subDays)(thisEnd, 7);
    const daily = await firebase_1.salesFirebaseApi.getDailySales('custom', lastStart, thisEnd);
    const weekArray = (weekStart) => {
        const out = [];
        for (let i = 0; i < 7; i++) {
            const d = new Date(weekStart);
            d.setDate(weekStart.getDate() + i);
            out.push(daily[toDateKey(d)] ?? 0);
        }
        return out;
    };
    return {
        thisWeek: weekArray(thisStart),
        lastWeek: weekArray(lastStart),
    };
}
