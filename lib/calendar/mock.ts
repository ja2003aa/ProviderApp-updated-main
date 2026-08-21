import type { CalendarEvent } from "../../app/calendar";
import { addMinutes } from "date-fns";

const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

// In-memory storage for events
let events: CalendarEvent[] = [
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
    color: "rgba(142, 142, 147, 0.28)",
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
    color: "rgba(142, 142, 147, 0.28)",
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
    color: "rgba(142, 142, 147, 0.28)",
    type: "makeup",
    employeeId: "1",
    clientName: "نورا العتيبي",
  },
];

// Normalize all existing events to use unified color
events = events.map(e => ({ ...e, color: "rgba(142, 142, 147, 0.28)" }));

export const calendarApi = {
  async listEvents(): Promise<CalendarEvent[]> {
    await delay();
    return events.map((e) => ({
      ...e,
      start: new Date(e.start),
      end: new Date(e.end),
      color: 'rgba(142, 142, 147, 0.28)', // Ensure all events use the unified color
    }));
  },

  async getTodayEvents(): Promise<CalendarEvent[]> {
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
        color: 'rgba(142, 142, 147, 0.28)', // Ensure all events use the unified color
      }));
  },

  async addEvent(event: Omit<CalendarEvent, "id">): Promise<CalendarEvent> {
    await delay();
    const newEvent: CalendarEvent = {
      ...event,
      id: `event_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      color: 'rgba(142, 142, 147, 0.28)', // Ensure all events use the unified color
    };
    events.push(newEvent);
    return { ...newEvent };
  },

  async updateEvent(id: string, updates: Partial<CalendarEvent>): Promise<CalendarEvent> {
    await delay();
    const index = events.findIndex((e) => e.id === id);
    if (index === -1) {
      // Event not found - create it (upsert behavior for initialEvents)
      const newEvent: CalendarEvent = {
        id,
        title: updates.title || 'موعد',
        start: updates.start || new Date(),
        end: updates.end || new Date(),
        color: 'rgba(142, 142, 147, 0.28)',
        ...updates,
        color: 'rgba(142, 142, 147, 0.28)', // Ensure unified color
      } as CalendarEvent;
      events.push(newEvent);
      return { ...newEvent };
    }
    events[index] = { 
      ...events[index], 
      ...updates,
      color: 'rgba(142, 142, 147, 0.28)', // Ensure all events use the unified color
    };
    return { ...events[index] };
  },

  async deleteEvent(id: string): Promise<void> {
    await delay();
    const index = events.findIndex((e) => e.id === id);
    if (index === -1) throw new Error("Event not found");
    events.splice(index, 1);
  },
};


