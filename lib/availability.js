"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAvailabilityForDate = exports.saveOverride = exports.saveWorkingTemplate = exports.getWorkingTemplate = void 0;
const firestore_1 = require("firebase/firestore");
const firebase_1 = require("./firebase");
const time_1 = require("./time");
const templateDocRef = (employeeId) => (0, firestore_1.doc)((0, firestore_1.collection)((0, firestore_1.doc)((0, firestore_1.collection)(firebase_1.db, 'employees'), employeeId), 'workingHours'), 'template');
const overrideDocRef = (employeeId, date) => (0, firestore_1.doc)((0, firestore_1.collection)((0, firestore_1.doc)((0, firestore_1.collection)(firebase_1.db, 'employees'), employeeId), 'workingHours'), `overrides/${date}`);
const getWorkingTemplate = async (employeeId) => {
    const ref = templateDocRef(employeeId);
    const snap = await (0, firestore_1.getDoc)(ref);
    if (snap.exists()) {
        const data = snap.data();
        return data;
    }
    return {
        timezone: 'Asia/Riyadh',
        weekly: {
            sun: [],
            mon: [],
            tue: [],
            wed: [],
            thu: [],
            fri: [],
            sat: [],
        },
    };
};
exports.getWorkingTemplate = getWorkingTemplate;
const saveWorkingTemplate = async (employeeId, template) => {
    const ref = templateDocRef(employeeId);
    await (0, firestore_1.setDoc)(ref, template, { merge: true });
};
exports.saveWorkingTemplate = saveWorkingTemplate;
const saveOverride = async (employeeId, override) => {
    const ref = overrideDocRef(employeeId, override.date);
    await (0, firestore_1.setDoc)(ref, override, { merge: true });
};
exports.saveOverride = saveOverride;
const getAvailabilityForDate = async (employeeId, date) => {
    const iso = (0, time_1.toLocalISODate)(date);
    const overrideRef = overrideDocRef(employeeId, iso);
    const overrideSnap = await (0, firestore_1.getDoc)(overrideRef);
    if (overrideSnap.exists()) {
        const data = overrideSnap.data();
        if (data.closed)
            return [];
        if (Array.isArray(data.slots))
            return data.slots;
    }
    const template = await (0, exports.getWorkingTemplate)(employeeId);
    const dayIndex = date.getDay(); // 0 Sun
    const key = time_1.DAY_KEYS[dayIndex];
    return template.weekly[key] || [];
};
exports.getAvailabilityForDate = getAvailabilityForDate;
