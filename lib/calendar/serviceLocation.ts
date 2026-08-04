import type { CalendarEvent } from '../../types/calendar';

/**
 * معنى موحّد في Firestore وتطبيق المزوّد:
 * - home: خدمة منزلية عند العميلة
 * - location: في استوديو/موقع مقدّمة الخدمة
 */
export type ServiceLocationType = 'home' | 'location';

/** تسمية موحّدة عندما تُقدَّم الخدمة في موقع الأرتست (وليس منزلي). */
export const CLIENT_HOME_SERVICE_LABEL = 'منزلي';
export const ARTIST_STUDIO_LOCATION_AT_LABEL = 'في الاستوديو';
export const ARTIST_STUDIO_LOCATION_BTN_LABEL = 'بالاستوديو';
export const ARTIST_STUDIO_LOCATION_TO_LABEL = 'للاستوديو';
export const ARTIST_STUDIO_LOCATION_PROFILE_LABEL = 'في الاستوديو (location)';

export type BookingServiceLocationSource = {
  serviceType?: string | null;
  isHomeService?: boolean | null;
  address?: string | null;
  district?: string | null;
  coordinates?: unknown;
  addressSnapshot?: unknown;
};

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
    // بعض الحجوزات القديمة خزّنت «عند العميلة» كـ location مع عنوان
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

export function isClientHomeVisit(
  event: Pick<CalendarEvent, 'serviceType' | 'isHomeService'>
): boolean {
  if (event.isHomeService === true) return true;
  if (event.serviceType === 'home') return true;
  return false;
}

export function isSalonVisit(
  event: Pick<CalendarEvent, 'serviceType' | 'isHomeService'>
): boolean {
  return !isClientHomeVisit(event);
}

export function getServiceLocationLabel(
  event: Pick<CalendarEvent, 'serviceType' | 'isHomeService'>
): string | null {
  if (isClientHomeVisit(event)) return CLIENT_HOME_SERVICE_LABEL;
  if (event.serviceType === 'location' || event.serviceType === 'home' || event.serviceType === 'both') {
    return ARTIST_STUDIO_LOCATION_AT_LABEL;
  }
  return null;
}

export function getServiceLocationIcon(
  event: Pick<CalendarEvent, 'serviceType' | 'isHomeService'>
): 'home-outline' | 'business-outline' {
  return isClientHomeVisit(event) ? 'home-outline' : 'business-outline';
}

export function extractBookingClientAddress(booking: BookingServiceLocationSource): string | undefined {
  if (booking.address && String(booking.address).trim()) {
    return String(booking.address).trim();
  }

  const snap = booking.addressSnapshot as
    | string
    | {
        formattedAddress?: string;
        address?: string;
        label?: string;
        street?: string;
        district?: string;
        city?: string;
        area?: string;
      }
    | null
    | undefined;

  if (!snap) return undefined;

  if (typeof snap === 'string' && snap.trim()) {
    return snap.trim();
  }

  if (typeof snap === 'object') {
    if (snap.formattedAddress?.trim()) return snap.formattedAddress.trim();
    if (snap.address?.trim()) return snap.address.trim();
    if (snap.label?.trim()) return snap.label.trim();
    const parts = [snap.street, snap.district || snap.area, snap.city].filter(
      (part) => typeof part === 'string' && part.trim()
    ) as string[];
    if (parts.length > 0) return parts.join('، ');
  }

  return undefined;
}

export function getClientLocationDisplay(
  event: Pick<CalendarEvent, 'serviceType' | 'isHomeService' | 'clientAddress' | 'clientDistrict'>
): string | null {
  if (!isClientHomeVisit(event)) return null;
  const address = event.clientAddress?.trim();
  if (address) return address;
  const district = event.clientDistrict?.trim();
  if (district) return district;
  return null;
}

export function shouldShowMapForEvent(
  event: Pick<
    CalendarEvent,
    'serviceType' | 'isHomeService' | 'clientCoordinates' | 'hasBookingAddress' | 'clientAddress'
  >
): boolean {
  if (!isClientHomeVisit(event)) return false;
  return !!(
    event.clientCoordinates ||
    event.hasBookingAddress ||
    (event.clientAddress && event.clientAddress.trim())
  );
}
