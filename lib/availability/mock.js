"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.availabilityApi = void 0;
const time_1 = require("../time");
const time_2 = require("../time");
const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));
// In-memory storage for working hours
const workingTemplates = new Map();
const dayOverrides = new Map(); // employeeId -> date -> override
// Default working hours: 9 AM - 5 PM for all days
const defaultTemplate = {
    timezone: "Asia/Riyadh",
    weekly: {
        sun: [{ startMins: 9 * 60, endMins: 17 * 60 }], // 9:00 - 17:00
        mon: [{ startMins: 9 * 60, endMins: 17 * 60 }],
        tue: [{ startMins: 9 * 60, endMins: 17 * 60 }],
        wed: [{ startMins: 9 * 60, endMins: 17 * 60 }],
        thu: [{ startMins: 9 * 60, endMins: 17 * 60 }],
        fri: [{ startMins: 9 * 60, endMins: 17 * 60 }],
        sat: [{ startMins: 9 * 60, endMins: 17 * 60 }],
    },
    updatedAt: Date.now(),
};
exports.availabilityApi = {
    async getWorkingTemplate(employeeId) {
        await delay();
        const template = workingTemplates.get(employeeId);
        if (template) {
            return template;
        }
        // Return default template
        const defaultCopy = JSON.parse(JSON.stringify(defaultTemplate));
        workingTemplates.set(employeeId, defaultCopy);
        return defaultCopy;
    },
    async saveWorkingTemplate(employeeId, template) {
        await delay();
        workingTemplates.set(employeeId, {
            ...template,
            updatedAt: Date.now(),
        });
    },
    async getAvailabilityForDate(employeeId, date) {
        await delay();
        const iso = (0, time_2.toLocalISODate)(date);
        const employeeOverrides = dayOverrides.get(employeeId);
        if (employeeOverrides) {
            const override = employeeOverrides.get(iso);
            if (override) {
                if (override.closed)
                    return [];
                if (override.slots)
                    return override.slots;
            }
        }
        const template = await this.getWorkingTemplate(employeeId);
        const dayIndex = date.getDay(); // 0 = Sunday
        const key = time_1.DAY_KEYS[dayIndex];
        return template.weekly[key] || [];
    },
    async saveOverride(employeeId, override) {
        await delay();
        if (!dayOverrides.has(employeeId)) {
            dayOverrides.set(employeeId, new Map());
        }
        const employeeOverrides = dayOverrides.get(employeeId);
        employeeOverrides.set(override.date, {
            ...override,
            updatedAt: Date.now(),
        });
    },
    async getOverride(employeeId, date) {
        await delay();
        const employeeOverrides = dayOverrides.get(employeeId);
        if (!employeeOverrides)
            return null;
        return employeeOverrides.get(date) || null;
    },
    async getAllOverrides(employeeId) {
        await delay();
        const employeeOverrides = dayOverrides.get(employeeId);
        if (!employeeOverrides)
            return [];
        return Array.from(employeeOverrides.values());
    },
    async deleteOverride(employeeId, date) {
        await delay();
        const employeeOverrides = dayOverrides.get(employeeId);
        if (employeeOverrides) {
            employeeOverrides.delete(date);
        }
    },
};
