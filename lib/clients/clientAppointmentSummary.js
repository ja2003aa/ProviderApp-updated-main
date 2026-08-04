"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseBookingDateTime = parseBookingDateTime;
exports.computeClientAppointmentSummary = computeClientAppointmentSummary;
exports.getEffectiveUpcomingAppointment = getEffectiveUpcomingAppointment;
const bookingStatusGuards_1 = require("../calendar/bookingStatusGuards");
/** Parse Firestore booking date + "10:00 AM" style time (local). */
function parseBookingDateTime(date, time) {
    if (!date)
        return new Date(NaN);
    if (!time?.trim()) {
        return new Date(`${date}T00:00:00`);
    }
    const parts = time.trim().split(/\s+/);
    if (parts.length < 2) {
        const [hours, minutes = '0'] = parts[0].split(':');
        const [year, month, day] = date.split('-').map(Number);
        return new Date(year, month - 1, day, parseInt(hours, 10), parseInt(minutes, 10));
    }
    const [timePart, period] = parts;
    const [hours, minutes = '0'] = timePart.split(':');
    let hour24 = parseInt(hours, 10);
    const periodUpper = period.toUpperCase();
    if (periodUpper === 'PM' && hour24 !== 12)
        hour24 += 12;
    else if (periodUpper === 'AM' && hour24 === 12)
        hour24 = 0;
    const [year, month, day] = date.split('-').map(Number);
    return new Date(year, month - 1, day, hour24, parseInt(minutes, 10));
}
function bookingWindow(b) {
    const start = parseBookingDateTime(b.date, b.time);
    let end = start;
    if (b.endTime?.trim()) {
        end = parseBookingDateTime(b.date, b.endTime);
    }
    if (isNaN(end.getTime()) || end <= start) {
        end = new Date(start.getTime() + 60 * 60 * 1000);
    }
    return { start, end };
}
function computeClientAppointmentSummary(bookings, now = new Date()) {
    const active = bookings.filter((b) => !(0, bookingStatusGuards_1.isCancellationBookingStatus)(b.bookingStatus));
    let lastBooking = null;
    let nextBooking = null;
    const pastBookings = [];
    for (const b of active) {
        const { start, end } = bookingWindow(b);
        if (isNaN(start.getTime()))
            continue;
        if (end < now) {
            pastBookings.push(b);
            if (!lastBooking) {
                lastBooking = b;
            }
            else {
                const lastEnd = bookingWindow(lastBooking).end;
                if (end > lastEnd)
                    lastBooking = b;
            }
        }
        else {
            if (!nextBooking) {
                nextBooking = b;
            }
            else {
                const nextStart = bookingWindow(nextBooking).start;
                if (start < nextStart)
                    nextBooking = b;
            }
        }
    }
    let lastVisit = null;
    if (lastBooking) {
        const { start } = bookingWindow(lastBooking);
        lastVisit = {
            id: lastBooking.id,
            service: lastBooking.serviceName || 'موعد',
            staff: lastBooking.staffName || '',
            date: start.toISOString(),
            total: lastBooking.total ?? 0,
        };
    }
    let upcomingAppointment = null;
    if (nextBooking) {
        const { start } = bookingWindow(nextBooking);
        upcomingAppointment = {
            id: nextBooking.id,
            service: nextBooking.serviceName || 'موعد',
            staff: nextBooking.staffName || '',
            scheduledFor: start.toISOString(),
            status: 'confirmed',
        };
    }
    return { lastVisit, upcomingAppointment, pastBookings };
}
/** Hide stale cached upcoming when end time has passed. */
function getEffectiveUpcomingAppointment(client) {
    const apt = client.upcomingAppointment;
    if (!apt?.scheduledFor)
        return null;
    const when = new Date(apt.scheduledFor);
    if (isNaN(when.getTime()) || when.getTime() < Date.now()) {
        return null;
    }
    return apt;
}
