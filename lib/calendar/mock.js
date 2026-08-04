"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.calendarApi = void 0;
const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));
// In-memory storage for events
let events = [
    {
        id: "1",
        title: "مكياج العروس",
        start: (() => {
            const date = new Date();
            date.setHours(10, 0, 0, 0);
            return date;
        })(),
        end: (() => {
            const date = new Date();
            date.setHours(12, 0, 0, 0);
            return date;
        })(),
        color: "rgba(152, 132, 180, 0.3)",
        notes: "حفلة عروس من 5 أشخاص",
        type: "makeup",
        employeeId: "1",
        clientName: "سارة أحمد",
    },
    {
        id: "2",
        title: "تصفيف الشعر",
        start: (() => {
            const date = new Date();
            date.setHours(14, 0, 0, 0);
            return date;
        })(),
        end: (() => {
            const date = new Date();
            date.setHours(15, 0, 0, 0);
            return date;
        })(),
        color: "rgba(152, 132, 180, 0.3)",
        type: "hair",
        employeeId: "2",
        clientName: "فاطمة محمد",
    },
    {
        id: "3",
        title: "مكياج مساء",
        start: (() => {
            const date = new Date();
            date.setHours(18, 0, 0, 0);
            return date;
        })(),
        end: (() => {
            const date = new Date();
            date.setHours(19, 15, 0, 0);
            return date;
        })(),
        color: "rgba(152, 132, 180, 0.3)",
        type: "makeup",
        employeeId: "1",
        clientName: "نورا العتيبي",
    },
];
// Normalize all existing events to use unified color
events = events.map(e => ({ ...e, color: "rgba(152, 132, 180, 0.3)" }));
exports.calendarApi = {
    async listEvents() {
        await delay();
        return events.map((e) => ({
            ...e,
            start: new Date(e.start),
            end: new Date(e.end),
            color: 'rgba(152, 132, 180, 0.3)', // Ensure all events use the unified color
        }));
    },
    async getTodayEvents() {
        await delay();
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);
        return events
            .filter((event) => {
            const eventDate = new Date(event.start);
            return eventDate >= today && eventDate < tomorrow;
        })
            .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime())
            .map((e) => ({
            ...e,
            start: new Date(e.start),
            end: new Date(e.end),
            color: 'rgba(152, 132, 180, 0.3)', // Ensure all events use the unified color
        }));
    },
    async addEvent(event) {
        await delay();
        const newEvent = {
            ...event,
            id: `event_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            color: 'rgba(152, 132, 180, 0.3)', // Ensure all events use the unified color
        };
        events.push(newEvent);
        return { ...newEvent };
    },
    async updateEvent(id, updates) {
        await delay();
        const index = events.findIndex((e) => e.id === id);
        if (index === -1) {
            // Event not found - create it (upsert behavior for initialEvents)
            const newEvent = {
                id,
                title: updates.title || 'موعد',
                start: updates.start || new Date(),
                end: updates.end || new Date(),
                color: 'rgba(152, 132, 180, 0.3)',
                ...updates,
                color: 'rgba(152, 132, 180, 0.3)', // Ensure unified color
            };
            events.push(newEvent);
            return { ...newEvent };
        }
        events[index] = {
            ...events[index],
            ...updates,
            color: 'rgba(152, 132, 180, 0.3)', // Ensure all events use the unified color
        };
        return { ...events[index] };
    },
    async deleteEvent(id) {
        await delay();
        const index = events.findIndex((e) => e.id === id);
        if (index === -1)
            throw new Error("Event not found");
        events.splice(index, 1);
    },
};
