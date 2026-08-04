"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveBookingServiceLocation = resolveBookingServiceLocation;
exports.isSalonVisit = isSalonVisit;
exports.canRevealStudioLocationForBooking = canRevealStudioLocationForBooking;
exports.bookingStylistId = bookingStylistId;
exports.normalizeStudioCoords = normalizeStudioCoords;
const VISIBLE_STUDIO_STATUSES = new Set(['confirmed', 'in_progress']);
function resolveBookingServiceLocation(booking) {
    const anyBooking = booking;
    const hasDeliveryAddress = !!((booking.address && String(booking.address).trim()) ||
        (booking.district && String(booking.district).trim()) ||
        anyBooking.coordinates ||
        anyBooking.addressSnapshot);
    if (booking.isHomeService === true) {
        return { serviceType: 'home', isHomeService: true };
    }
    if (booking.isHomeService === false) {
        return { serviceType: 'location', isHomeService: false };
    }
    if (booking.serviceType === 'home') {
        return { serviceType: 'home', isHomeService: true };
    }
    if (booking.serviceType === 'location') {
        if (hasDeliveryAddress) {
            return { serviceType: 'home', isHomeService: true };
        }
        return { serviceType: 'location', isHomeService: false };
    }
    if (hasDeliveryAddress) {
        return { serviceType: 'home', isHomeService: true };
    }
    return { serviceType: 'location', isHomeService: false };
}
function isSalonVisit(booking) {
    return resolveBookingServiceLocation(booking).serviceType === 'location';
}
function canRevealStudioLocationForBooking(booking) {
    const status = String(booking.bookingStatus || '').trim();
    if (!VISIBLE_STUDIO_STATUSES.has(status)) {
        return false;
    }
    return isSalonVisit(booking);
}
function bookingStylistId(booking) {
    return String(booking.stylistId || booking.stylistID || '').trim();
}
function normalizeStudioCoords(raw) {
    if (!raw || typeof raw !== 'object')
        return null;
    const coords = raw;
    const lat = coords.latitude ?? coords.lat ?? coords._lat ?? coords._latitude;
    const lng = coords.longitude ?? coords.lng ?? coords._long ?? coords._longitude;
    if (typeof lat === 'number' && typeof lng === 'number') {
        return { latitude: lat, longitude: lng };
    }
    return null;
}
//# sourceMappingURL=studioLocationLogic.js.map