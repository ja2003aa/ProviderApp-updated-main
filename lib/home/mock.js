"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.homeApi = void 0;
const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));
// Mock today's earnings
exports.homeApi = {
    async getTodayEarnings() {
        await delay();
        return {
            today: 1250,
            yesterday: 980,
        };
    },
    async getWeeklyEarnings() {
        await delay();
        // 7 days: Sunday to Saturday
        return {
            thisWeek: [320, 450, 280, 520, 380, 290, 180], // Current week
            lastWeek: [280, 400, 250, 480, 350, 260, 150], // Previous week
        };
    },
    async getTodayAppointments(events) {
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
            .slice(0, 3);
    },
};
