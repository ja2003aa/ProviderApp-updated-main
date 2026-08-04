"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.computeLifecycleStage = computeLifecycleStage;
exports.computeLoyaltyTag = computeLoyaltyTag;
exports.getLifecycleLabel = getLifecycleLabel;
exports.getLoyaltyLabel = getLoyaltyLabel;
const DAYS_MS = 24 * 60 * 60 * 1000;
function daysSince(date) {
    return Math.floor((Date.now() - new Date(date).getTime()) / DAYS_MS);
}
function daysBetween(date1, date2) {
    return Math.floor((new Date(date2).getTime() - new Date(date1).getTime()) / DAYS_MS);
}
function averageIntervalDays(client) {
    const visits = client.visitHistory
        .slice()
        .sort((a, b) => a.date.localeCompare(b.date))
        .filter((v) => v.date);
    if (visits.length < 2)
        return 45; // default
    const intervals = [];
    for (let i = 1; i < visits.length; i++) {
        const days = daysBetween(visits[i - 1].date, visits[i].date);
        if (days > 0)
            intervals.push(days);
    }
    if (intervals.length === 0)
        return 45;
    const sum = intervals.reduce((a, b) => a + b, 0);
    return Math.round(sum / intervals.length);
}
function computeLifecycleStage(client) {
    const visits = client.visitHistory.slice().sort((a, b) => b.date.localeCompare(a.date));
    const lastVisit = visits[0];
    const firstVisit = visits[visits.length - 1];
    if (!lastVisit)
        return "new";
    const daysSinceLast = daysSince(lastVisit.date);
    const daysSinceFirst = firstVisit ? daysSince(firstVisit.date) : daysSince(client.createdAt);
    // 1. Dormant: no visits for 180+ days
    if (daysSinceLast >= 180)
        return "dormant";
    // 2. At-risk: exceeded expected next visit by 1.5x average cycle
    const avgCycle = averageIntervalDays(client);
    const expectedNext = daysSinceLast;
    if (expectedNext > avgCycle * 1.5 && visits.length > 1) {
        return "at_risk";
    }
    // 3. New: first visit within 30 days and <= 1 visit total
    if (daysSinceFirst <= 30 && visits.length <= 1) {
        return "new";
    }
    // 4. Active: last visit within 90 days
    if (daysSinceLast <= 90) {
        return "active";
    }
    // Fallback: if last visit > 90 days but < 180, consider at-risk
    return "at_risk";
}
function computeLoyaltyTag(client) {
    const visits = client.visitHistory.slice().sort((a, b) => b.date.localeCompare(a.date));
    if (visits.length < 3)
        return null;
    const now = Date.now();
    const cutoff120 = now - 120 * DAYS_MS;
    const recentVisits = visits.filter((v) => new Date(v.date).getTime() >= cutoff120);
    if (recentVisits.length < 3)
        return null;
    const avgCycle = averageIntervalDays(client);
    if (avgCycle <= 42) {
        return "loyal";
    }
    return null;
}
function getLifecycleLabel(stage) {
    switch (stage) {
        case "new":
            return "عميلة جديدة";
        case "active":
            return "نشطة";
        case "at_risk":
            return "مهددة بالفقد";
        case "dormant":
            return "خاملة";
        default:
            return stage;
    }
}
function getLoyaltyLabel(tag) {
    switch (tag) {
        case "vip":
            return "VIP";
        case "loyal":
            return "عميلة وفيّة";
        default:
            return tag;
    }
}
