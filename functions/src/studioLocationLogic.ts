type ServiceLocationType = 'home' | 'location';

type BookingServiceLocationSource = {
  serviceType?: string | null;
  isHomeService?: boolean | null;
  address?: string | null;
  district?: string | null;
  coordinates?: unknown;
  addressSnapshot?: unknown;
};

export type StudioLocationBooking = BookingServiceLocationSource & {
  userId?: string;
  stylistId?: string;
  stylistID?: string;
  bookingStatus?: string | null;
};

export type StudioPrivateLocation = {
  coords: { latitude: number; longitude: number } | null;
  address: string | null;
};

const VISIBLE_STUDIO_STATUSES = new Set(['confirmed', 'in_progress']);

export function resolveBookingServiceLocation(
  booking: BookingServiceLocationSource
): { serviceType: ServiceLocationType; isHomeService: boolean } {
  const anyBooking = booking as Record<string, unknown>;
  const hasDeliveryAddress = !!(
    (booking.address && String(booking.address).trim()) ||
    (booking.district && String(booking.district).trim()) ||
    anyBooking.coordinates ||
    anyBooking.addressSnapshot
  );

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

export function isSalonVisit(booking: BookingServiceLocationSource): boolean {
  return resolveBookingServiceLocation(booking).serviceType === 'location';
}

export function canRevealStudioLocationForBooking(booking: StudioLocationBooking): boolean {
  const status = String(booking.bookingStatus || '').trim();
  if (!VISIBLE_STUDIO_STATUSES.has(status)) {
    return false;
  }
  return isSalonVisit(booking);
}

export function bookingStylistId(booking: StudioLocationBooking): string {
  return String(booking.stylistId || booking.stylistID || '').trim();
}

export function normalizeStudioCoords(raw: unknown): StudioPrivateLocation['coords'] {
  if (!raw || typeof raw !== 'object') return null;
  const coords = raw as Record<string, unknown>;
  const lat = coords.latitude ?? coords.lat ?? coords._lat ?? coords._latitude;
  const lng = coords.longitude ?? coords.lng ?? coords._long ?? coords._longitude;
  if (typeof lat === 'number' && typeof lng === 'number') {
    return { latitude: lat, longitude: lng };
  }
  return null;
}
