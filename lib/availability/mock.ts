import type { WorkingTemplate, TimeRange, DayKey, DayOverride } from "../availability";
import { DAY_KEYS } from "../time";
import { toLocalISODate } from "../time";

const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

// In-memory storage for working hours
const workingTemplates = new Map<string, WorkingTemplate>();
const dayOverrides = new Map<string, Map<string, DayOverride>>(); // employeeId -> date -> override

// Default working hours: 9 AM - 5 PM for all days
const defaultTemplate: WorkingTemplate = {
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

export const availabilityApi = {
  async getWorkingTemplate(employeeId: string): Promise<WorkingTemplate> {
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

  async saveWorkingTemplate(employeeId: string, template: WorkingTemplate): Promise<void> {
    await delay();
    workingTemplates.set(employeeId, {
      ...template,
      updatedAt: Date.now(),
    });
  },

  async getAvailabilityForDate(employeeId: string, date: Date): Promise<TimeRange[]> {
    await delay();
    const iso = toLocalISODate(date);
    const employeeOverrides = dayOverrides.get(employeeId);
    if (employeeOverrides) {
      const override = employeeOverrides.get(iso);
      if (override) {
        if (override.closed) return [];
        if (override.slots) return override.slots;
      }
    }
    const template = await this.getWorkingTemplate(employeeId);
    const dayIndex = date.getDay(); // 0 = Sunday
    const key = DAY_KEYS[dayIndex] as DayKey;
    return template.weekly[key] || [];
  },

  async saveOverride(employeeId: string, override: DayOverride): Promise<void> {
    await delay();
    if (!dayOverrides.has(employeeId)) {
      dayOverrides.set(employeeId, new Map());
    }
    const employeeOverrides = dayOverrides.get(employeeId)!;
    employeeOverrides.set(override.date, {
      ...override,
      updatedAt: Date.now(),
    });
  },

  async getOverride(employeeId: string, date: string): Promise<DayOverride | null> {
    await delay();
    const employeeOverrides = dayOverrides.get(employeeId);
    if (!employeeOverrides) return null;
    return employeeOverrides.get(date) || null;
  },

  async getAllOverrides(employeeId: string): Promise<DayOverride[]> {
    await delay();
    const employeeOverrides = dayOverrides.get(employeeId);
    if (!employeeOverrides) return [];
    return Array.from(employeeOverrides.values());
  },

  async deleteOverride(employeeId: string, date: string): Promise<void> {
    await delay();
    const employeeOverrides = dayOverrides.get(employeeId);
    if (employeeOverrides) {
      employeeOverrides.delete(date);
    }
  },
};

