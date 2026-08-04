"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.expandOffPeriodsToDateSet = expandOffPeriodsToDateSet;
exports.toggleOffPeriodDate = toggleOffPeriodDate;
exports.addOffPeriodRange = addOffPeriodRange;
exports.removeOffPeriodDate = removeOffPeriodDate;
function ymdFromDate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}
/** Expand off periods to individual YYYY-MM-DD keys for calendar UI */
function expandOffPeriodsToDateSet(periods) {
    const out = new Set();
    if (!periods?.length)
        return out;
    for (const period of periods) {
        if ('date' in period && period.date) {
            out.add(period.date);
            continue;
        }
        if ('startDate' in period && period.startDate && period.endDate) {
            const start = new Date(period.startDate + 'T12:00:00');
            const end = new Date(period.endDate + 'T12:00:00');
            for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
                out.add(ymdFromDate(d));
            }
        }
    }
    return out;
}
function dateSetToOffPeriods(dates) {
    return Array.from(dates)
        .sort()
        .map((date) => ({ date }));
}
function toggleOffPeriodDate(periods, dateYmd) {
    const set = expandOffPeriodsToDateSet(periods);
    if (set.has(dateYmd)) {
        set.delete(dateYmd);
    }
    else {
        set.add(dateYmd);
    }
    return dateSetToOffPeriods(set);
}
function addOffPeriodRange(periods, startYmd, endYmd) {
    const set = expandOffPeriodsToDateSet(periods);
    const start = new Date(startYmd + 'T12:00:00');
    const end = new Date(endYmd + 'T12:00:00');
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        set.add(ymdFromDate(d));
    }
    return dateSetToOffPeriods(set);
}
function removeOffPeriodDate(periods, dateYmd) {
    const set = expandOffPeriodsToDateSet(periods);
    set.delete(dateYmd);
    return dateSetToOffPeriods(set);
}
