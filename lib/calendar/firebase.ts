import {
  collection,
  query,
  where,
  getDocs,
  orderBy,
  addDoc,
  Timestamp,
  serverTimestamp,
  onSnapshot,
  Unsubscribe,
  doc,
  getDoc,
  updateDoc,
  deleteDoc,
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { primeClientAvatarCache } from '../avatar/clientAvatarService';
import { FinalPriceStatus } from '../constants/finalPriceStatus';
import { linkBookingToOrderDocument } from '../sales/firebase';
import {
  FINAL_PRICE_LOCKED_MESSAGE,
  isArtistFinalPriceLocked,
} from './finalPriceGuards';
import {
  coerceToDate,
  normalizeBookingDateYmd,
  parseBookingTimeString,
} from './bookingDateTime';
import {
  BOOKING_CANCEL_FORBIDDEN_MESSAGE,
  isBookingCancellationLocked,
  isCancellationBookingStatus,
} from './bookingStatusGuards';
import type { CalendarEvent, BookingStatus } from '../../types/calendar';
import {
  resolvePersonalEventColorOption,
  PERSONAL_EVENT_SERVICE_ID,
  PERSONAL_EVENT_SOURCE,
} from './personalEvent';
import {
  resolveClientDisplayName,
  resolveClientPhone,
} from '../user/userProfileSchema';
import { addMinutes, format } from 'date-fns';
import {
  extractBookingClientAddress,
  isClientHomeVisit,
  resolveBookingServiceLocation,
} from './serviceLocation';
import {
  normalizeAvatarColorIndex,
  resolveUserAvatarUrl,
} from '../avatar/personAvatar';
import { coerceTravelDeadline } from '../booking/travelBookingPolicy';
import { getClientId, normalizeToE164 } from '../clients/phone-utils';
import {
  resolveStylistId,
  STYLIST_ID_QUERY_FIELDS,
  type StylistIdField,
} from '../resolveStylistId';

type EventUserInfo = {
  name: string;
  phone: string;
  district?: string;
  avatarUrl?: string | null;
  avatarColorIndex?: number | null;
};

function bookingUserCacheKey(stylistId: string, clientUserId: string) {
  return `${stylistId}:${clientUserId}`;
}

const bookingUserInfoCache = new Map<string, EventUserInfo>();
const bookingClientUpsertedKeys = new Set<string>();

async function enrichEventsWithUserInfo(
  events: CalendarEvent[],
  stylistId: string
): Promise<CalendarEvent[]> {
  const userIds = new Set(
    events.map((event) => event.clientId).filter(Boolean) as string[]
  );
  if (userIds.size === 0) return events;

  const userInfoMap = new Map<string, EventUserInfo>();

  for (const clientUserId of userIds) {
    const cached = bookingUserInfoCache.get(bookingUserCacheKey(stylistId, clientUserId));
    if (cached) {
      userInfoMap.set(clientUserId, cached);
    }
  }

  const uncachedUserIds = [...userIds].filter(
    (clientUserId) => !bookingUserInfoCache.has(bookingUserCacheKey(stylistId, clientUserId))
  );

  if (uncachedUserIds.length > 0) {
    const { clientsFirebaseApi } = await import('../clients/firebase-clients-api');

    await Promise.all(
      uncachedUserIds.map(async (clientUserId) => {
        try {
          const userRef = doc(db, 'users', clientUserId);
          const userSnap = await getDoc(userRef);
          if (!userSnap.exists()) return;

          const userData = userSnap.data();
          const phone =
            String(userData.phoneNumber || userData.phone || '').trim() ||
            resolveClientPhone(userData as Record<string, unknown>);
          const name = resolveClientDisplayName(
            userData as Record<string, unknown>,
            null
          );
          const cacheKey = bookingUserCacheKey(stylistId, clientUserId);

          if (phone && !bookingClientUpsertedKeys.has(cacheKey)) {
            try {
              await clientsFirebaseApi.upsertClient(
                stylistId,
                phone,
                {
                  name,
                  phone,
                  email: userData.email || null,
                  city: userData.city || null,
                  district: userData.district || null,
                },
                clientUserId,
                'registered'
              );
              bookingClientUpsertedKeys.add(cacheKey);
            } catch (clientError) {
              console.warn(`Could not upsert client for user ${clientUserId}:`, clientError);
            }
          }

          const userInfo = await fetchEventUserInfo(
            clientUserId,
            stylistId,
            userData as Record<string, unknown>
          );
          bookingUserInfoCache.set(cacheKey, userInfo);
          userInfoMap.set(clientUserId, userInfo);
        } catch (error) {
          console.warn(`Could not fetch user ${clientUserId}:`, error);
        }
      })
    );
  }

  return events.map((event) => {
    if (event.clientId && userInfoMap.has(event.clientId)) {
      return applyUserInfoToEvent(event, userInfoMap.get(event.clientId)!);
    }
    return event;
  });
}

function bookingsFromSnapshot(snapshot: { forEach: (fn: (doc: { id: string; data: () => Record<string, unknown> }) => void) => void }): BookingDocument[] {
  const allBookings: BookingDocument[] = [];
  const bookingIds = new Set<string>();

  snapshot.forEach((docSnap) => {
    if (!bookingIds.has(docSnap.id)) {
      bookingIds.add(docSnap.id);
      allBookings.push({ id: docSnap.id, ...docSnap.data() } as BookingDocument);
    }
  });

  return allBookings.sort((a, b) => {
    if (a.date !== b.date) {
      return (a.date || '').localeCompare(b.date || '');
    }
    const timeA = a.time || a.startTime || '';
    const timeB = b.time || b.startTime || '';
    return timeA.localeCompare(timeB);
  });
}

function attachEmployeeNameMap(
  events: CalendarEvent[],
  allBookings: BookingDocument[]
): CalendarEvent[] {
  const employeeNameMap = new Map<string, string>();
  allBookings.forEach((booking) => {
    const salonId = resolveStylistId(booking);
    const providerName = resolveBookingProviderName(booking);
    if (salonId && providerName) {
      employeeNameMap.set(salonId, providerName);
    }
  });

  if (employeeNameMap.size === 0) return events;

  return events.map((event) => {
    (event as CalendarEvent & { __employeeNameMap?: Map<string, string> }).__employeeNameMap =
      employeeNameMap;
    return event;
  });
}

async function fetchEventUserInfo(
  clientUserId: string,
  stylistId: string,
  userData: Record<string, unknown>
): Promise<EventUserInfo> {
  const phone = resolveClientPhone(userData);
  const info: EventUserInfo = {
    name: resolveClientDisplayName(userData, null),
    phone,
    district: (userData.district || userData.area) as string | undefined,
    avatarUrl: resolveUserAvatarUrl(userData),
    avatarColorIndex: null,
  };

  let salonClientId: string | null = null;
  if (stylistId && phone) {
    try {
      salonClientId = getClientId(stylistId, normalizeToE164(phone));
      const clientSnap = await getDoc(doc(db, 'clients', salonClientId));
      if (clientSnap.exists()) {
        info.avatarColorIndex = normalizeAvatarColorIndex(
          (clientSnap.data() as Record<string, unknown>).avatarColorIndex
        );
      }
    } catch {
      // avatar color is optional
    }
  }

  primeClientAvatarCache(
    { userId: clientUserId, salonClientId },
    {
      avatarUrl: info.avatarUrl ?? null,
      colorIndex: info.avatarColorIndex,
    }
  );

  return info;
}

function applyUserInfoToEvent(event: CalendarEvent, userInfo: EventUserInfo): CalendarEvent {
  const homeVisit = isClientHomeVisit(event);
  return {
    ...event,
    clientName: userInfo.name,
    clientPhone: userInfo.phone,
    clientDistrict: homeVisit
      ? (event.clientDistrict || userInfo.district)
      : event.clientDistrict,
    clientAddress: homeVisit
      ? (event.clientAddress || userInfo.district || undefined)
      : event.clientAddress,
    clientAvatarUrl: userInfo.avatarUrl || event.clientAvatarUrl || null,
    clientAvatarColorIndex:
      userInfo.avatarColorIndex ?? event.clientAvatarColorIndex ?? null,
  };
}

export interface BookingDocument {
  id: string;
  LastRescheduledAt?: Timestamp | null;
  RescheduleCount?: number;
  basePrice?: number;
  baseTotal?: number;
  createdAt: Timestamp;
  date: string; // "2026-02-07"
  duration: string; // "60"
  endTime: string; // "11:00 AM"
  orderId: string;
  providerId?: string;
  providerName?: string;
  /** Customer app writes the team member name here instead of `providerName` */
  providerNameSnapshot?: string;
  quantity?: number;
  serviceID?: string;
  /** Customer app writes the service key here instead of `serviceID` */
  serviceId?: string;
  serviceName?: string; // Legacy field
  serviceNameSnapshot?: string; // Actual field in Firestore - use this!
  specExtraFeeTotal?: number;
  /** Customer app spelling of `specExtraFeeTotal` */
  specsExtraFeeTotal?: number;
  /** Customer app spelling of `RescheduleCount` / `LastRescheduledAt` */
  rescheduleCount?: number;
  lastRescheduledAt?: Timestamp | null;
  specs?: any;
  stylistID?: string; // Legacy field (PascalCase) - may not exist
  stylistId: string; // Actual field in Firestore (camelCase)
  /** Explicit team member id for calendar column (preferred over inferring from stylistId/providerId) */
  teamMemberId?: string;
  time: string; // "10:00 AM"
  updatedAt: Timestamp;
  userId: string;
  serviceType?: 'home' | 'location' | 'both' | null; // Type of service: home service or at location
  isHomeService?: boolean | null;
  address?: string | null; // Address for home service
  district?: string | null; // District name for home service
  bookingStatus?: BookingStatus; // Status of the booking
  priceTypeSnapshot?: 'fixed' | 'range' | string;
  baseUnitPriceSnapshot?: number;
  finalPrice?: number | null;
  finalPriceStatus?: string | null;
  finalPriceUpdatedAt?: Timestamp | null;
  finalPriceUpdatedBy?: string | null;
  bookingSource?: string;
  personalEventTitle?: string;
  personalEventPlace?: string;
  personalEventPerson?: string;
  personalEventColor?: string;
  /** Travel booking (remote home service) */
  serviceTier?: string | null;
  travelApprovalStatus?: string | null;
  travelApprovalDeadlineAt?: Timestamp | Date | null;
  travelDepositDeadlineAt?: Timestamp | Date | null;
  artistTravelFee?: number | null;
  travelDepositAmount?: number | null;
  distanceKm?: number | null;
  baseTotal?: number | null;
  depositAmountRequired?: number | null;
  remainingAmountRequired?: number | null;
  grandTotal?: number | null;
  startTime?: string;
  addressSnapshot?: unknown;
}

/**
 * Provider-created bookings use `providerName` / `serviceID` / `RescheduleCount`;
 * customer-app bookings use the snapshot/camelCase spellings. Read both.
 */
export function resolveBookingProviderName(booking: Partial<BookingDocument>): string {
  return String(booking?.providerName || booking?.providerNameSnapshot || '').trim();
}

export function resolveBookingServiceKey(booking: Partial<BookingDocument>): string {
  return String(booking?.serviceID || booking?.serviceId || '').trim();
}

export function resolveBookingRescheduleCount(booking: Record<string, unknown>): number {
  const pascal = Number(booking?.RescheduleCount);
  if (Number.isFinite(pascal)) return pascal;
  const camel = Number(booking?.rescheduleCount);
  return Number.isFinite(camel) ? camel : 0;
}

/**
 * Convert time string (e.g., "10:00 AM") to Date object
 */
function parseTimeString(timeStr: string, dateStr: string): Date {
  const dateYmd = normalizeBookingDateYmd(dateStr) ?? String(dateStr).slice(0, 10);
  const parsed = parseBookingTimeString(timeStr, dateYmd);
  if (parsed) return parsed;

  console.error('Error parsing time string:', timeStr, 'for date', dateStr);
  return new Date(Number.NaN);
}

function coerceBookingFallbackDate(date: unknown): Date {
  const parsed = coerceToDate(date);
  return parsed ?? new Date(Number.NaN);
}

/**
 * Convert booking document to CalendarEvent
 * Note: We use providerName and can fetch clientName from clients collection if needed
 */
function extractDistrictFromAddress(address?: string | null): string | undefined {
  if (!address) return undefined;

  try {
    // حاول استخراج "حي xxx" إن وُجِد
    const hayIndex = address.indexOf('حي ');
    if (hayIndex !== -1) {
      const rest = address.slice(hayIndex + 3);
      const commaIndex = rest.indexOf(',');
      const district = (commaIndex !== -1 ? rest.slice(0, commaIndex) : rest).trim();
      if (district) return district;
    }

    // fallback: أول جزء قبل الفاصلة
    const commaIdx = address.indexOf(',');
    const firstPart = (commaIdx !== -1 ? address.slice(0, commaIdx) : address).trim();
    return firstPart || undefined;
  } catch {
    return undefined;
  }
}

/** Which team column this booking belongs to — supports legacy docs and new provider-manual shape */
function resolveBookingEmployeeId(booking: BookingDocument): string {
  const explicit = (booking as BookingDocument & { teamMemberId?: string }).teamMemberId;
  if (explicit && String(explicit).trim()) return String(explicit).trim();
  const pid = booking.providerId != null ? String(booking.providerId) : '';
  const sid = resolveStylistId(booking);
  // New manual bookings: stylistId = salon account id, providerId = team_* (expert filter + column)
  if (pid.startsWith('team_')) return pid;
  // Legacy: stylistId held team_* employee id
  if (sid.startsWith('team_')) return sid;
  return pid || sid;
}

function bookingToCalendarEvent(booking: BookingDocument): CalendarEvent {
  const dateYmd = normalizeBookingDateYmd(booking.date);
  // Use startTime if time is not available (new schema uses startTime)
  const timeString = booking.time || booking.startTime || '';
  const startDate = timeString && dateYmd
    ? parseTimeString(timeString, dateYmd)
    : coerceBookingFallbackDate(booking.date);
  
  const durationRaw =
    booking.duration ||
    (booking as BookingDocument & { durationMinSnapshot?: string }).durationMinSnapshot ||
    '60';
  const durationMinutes = parseInt(String(durationRaw), 10) || 60;

  // Calculate end time from duration or use endTime if available
  let endDate: Date;
  if (booking.endTime && dateYmd) {
    endDate = parseTimeString(booking.endTime, dateYmd);
    if (
      Number.isNaN(endDate.getTime()) ||
      endDate.getTime() <= startDate.getTime()
    ) {
      endDate = addMinutes(startDate, durationMinutes);
    }
  } else {
    endDate = addMinutes(startDate, durationMinutes);
  }
  
  const bookingSource = String(
    (booking as BookingDocument & { bookingSource?: string }).bookingSource || ''
  ).trim();
  const serviceKey = resolveBookingServiceKey(booking);
  const isPersonal =
    bookingSource === PERSONAL_EVENT_SOURCE ||
    serviceKey === PERSONAL_EVENT_SERVICE_ID;
  const personalEventTitle =
    (booking as BookingDocument).personalEventTitle?.trim() || '';
  const personalEventPerson =
    (booking as BookingDocument).personalEventPerson?.trim() || '';
  const personalEventPlace =
    (booking as BookingDocument).personalEventPlace?.trim() || '';
  const personalEventColor = resolvePersonalEventColorOption(
    (booking as BookingDocument).personalEventColor
  ).background;

  // Use serviceNameSnapshot (actual Firestore field) instead of serviceName
  const serviceName = isPersonal
    ? personalEventTitle || 'حدث شخصي'
    : booking.serviceNameSnapshot || booking.serviceName || 'موعد';
  const clientNameSnapshot =
    (booking as BookingDocument & { clientNameSnapshot?: string }).clientNameSnapshot || '';
  const stylistNameSnapshot =
    (booking as BookingDocument & { stylistNameSnapshot?: string }).stylistNameSnapshot || '';
  
  // Calculate booking status with auto-completion logic
  // DEFAULT BEHAVIOR: If 24 hours have passed since appointment end time, auto-set to 'completed'
  // EXCEPTION: If stylist/admin manually updated the status, respect their choice (don't auto-complete)
  let bookingStatus: BookingStatus = booking.bookingStatus || 'confirmed';
  const now = new Date();
  const hoursSinceEnd = (now.getTime() - endDate.getTime()) / (1000 * 60 * 60);
  
  // Check if status was manually updated by stylist/admin
  // If updatedAt exists and is recent (within last 7 days), it's a manual update
  // We use 7 days to ensure we respect manual changes even if they happened a few days ago
  const updatedAt = (booking as any).updatedAt;
  let wasManuallyUpdated = false;
  if (updatedAt) {
    const updatedAtDate = updatedAt.toDate ? updatedAt.toDate() : new Date(updatedAt);
    const hoursSinceUpdate = (now.getTime() - updatedAtDate.getTime()) / (1000 * 60 * 60);
    // If updated within last 7 days, consider it a manual update by stylist/admin
    wasManuallyUpdated = hoursSinceUpdate < (7 * 24);
  }
  
  // DEFAULT BEHAVIOR: Auto-complete if 24 hours have passed and status is still 'confirmed' or 'in_progress'
  // EXCEPTION: Don't auto-complete if stylist/admin manually updated the status (respect their choice)
  // Personal events and travel-pipeline bookings never auto-complete
  if (
    !isPersonal &&
    hoursSinceEnd >= 24 &&
    (bookingStatus === 'confirmed' || bookingStatus === 'in_progress') &&
    !wasManuallyUpdated
  ) {
    // Auto-complete: 24 hours passed and no manual update
    bookingStatus = 'completed';
  } else if (wasManuallyUpdated && hoursSinceEnd >= 24) {
    // Exception: Respect manual status update even after 24 hours
  }
  
  // حاول جلب منطقة العميل من booking نفسه (district أو address)
  let bookingClientDistrict: string | undefined;
  if (booking.district) {
    bookingClientDistrict = booking.district || undefined;
  } else if (booking.address) {
    bookingClientDistrict = extractDistrictFromAddress(booking.address);
  }

  // Extract coordinates for home service from booking (for new appointments)
  let clientCoordinates: { latitude: number; longitude: number } | null = null;
  try {
    const anyBooking = booking as any;
    // Common patterns:
    // - booking.coordinates: { latitude, longitude }
    // - booking.addressSnapshot.coordinates: { latitude, longitude } or GeoPoint
    const directCoords = anyBooking.coordinates;
    const snapshotCoords = anyBooking.addressSnapshot?.coordinates;
    const rawCoords = directCoords || snapshotCoords;
    if (rawCoords) {
      // Firestore GeoPoint-like
      const lat = rawCoords.latitude ?? rawCoords.lat ?? rawCoords._lat ?? rawCoords._latitude;
      const lng = rawCoords.longitude ?? rawCoords.lng ?? rawCoords._long ?? rawCoords._longitude;
      if (typeof lat === 'number' && typeof lng === 'number') {
        clientCoordinates = { latitude: lat, longitude: lng };
      }
    }
  } catch (e) {
    console.warn('⚠️ Failed to extract coordinates from booking:', (e as any)?.message);
  }

  const rawOrderId = typeof booking.orderId === 'string' ? booking.orderId.trim() : '';
  // Keep order id even when it matches booking id — travel approve callable needs orders/{orderId}.
  const orderFirestoreId = rawOrderId || undefined;

  const hasBookingAddress = !!(
    booking.district ||
    booking.address ||
    clientCoordinates
  );

  const bookingClientAddress = extractBookingClientAddress(booking);
  const serviceLocation = resolveBookingServiceLocation(booking);

  const calendarEvent: any = {
    // Always key calendar events by booking document id so multi-booking orders
    // (same orderId, different slots) each render as their own appointment.
    id: booking.id,
    bookingDocumentId: booking.id, // CRITICAL: Store actual Firestore document ID for updates
    orderFirestoreId,
    title: serviceName,
    start: startDate,
    end: endDate,
    color: isPersonal ? personalEventColor : 'rgba(142, 142, 147, 0.28)',
    type: isPersonal ? PERSONAL_EVENT_SERVICE_ID : serviceKey || serviceName || 'other',
    serviceName: serviceName, // Use serviceNameSnapshot
    employeeId: resolveBookingEmployeeId(booking),
    /** Salon document id — used by calendar grid to show customer-app bookings on owner column */
    stylistId: resolveStylistId(booking),
    clientId: booking.userId,
    // Prefer live user profile later; fall back to booking snapshots from customer app
    clientName: clientNameSnapshot || undefined,
    clientAvatarUrl:
      (typeof (booking as BookingDocument & { clientAvatarUrl?: string }).clientAvatarUrl ===
      'string' &&
        (booking as BookingDocument & { clientAvatarUrl?: string }).clientAvatarUrl) ||
      null,
    clientAvatarColorIndex: normalizeAvatarColorIndex(
      (booking as BookingDocument & { clientAvatarColorIndex?: unknown }).clientAvatarColorIndex
    ),
    // CRITICAL: Store providerName directly in the event so each appointment keeps its own name
    // This prevents issues when multiple appointments have same stylistID but different providerName
    employeeName: resolveBookingProviderName(booking) || stylistNameSnapshot || undefined,
    // CRITICAL: Store providerId (team member ID) so we can look up employee name from team array
    providerId: booking.providerId, // This is the team member ID (e.g., "team_1769961327959")
    providerName: resolveBookingProviderName(booking) || stylistNameSnapshot || undefined,
    // Note: clientName can be fetched from clients collection using booking.userId
    notes: booking.specs ? JSON.stringify(booking.specs) : undefined,
    numberOfPeople: booking.quantity || 1,
    serviceType: serviceLocation.serviceType,
    isHomeService: serviceLocation.isHomeService,
    hasBookingAddress,
    bookingStatus: bookingStatus,
    bookingSource: isPersonal ? PERSONAL_EVENT_SOURCE : bookingSource || undefined,
    isPersonalEvent: isPersonal,
    personalEventTitle: isPersonal ? personalEventTitle : undefined,
    personalEventPlace: isPersonal ? personalEventPlace : undefined,
    personalEventPerson: isPersonal ? personalEventPerson : undefined,
    personalEventColor: isPersonal ? personalEventColor : undefined,
    priceTypeSnapshot: (booking as any).priceTypeSnapshot,
    baseUnitPriceSnapshot: (booking as any).baseUnitPriceSnapshot,
    finalPrice: (booking as any).finalPrice ?? null,
    finalPriceStatus: (booking as any).finalPriceStatus ?? null,
    finalPriceUpdatedAt: (booking as any).finalPriceUpdatedAt ?? null,
    finalPriceUpdatedBy: (booking as any).finalPriceUpdatedBy ?? null,
    clientAddress: bookingClientAddress,
    clientDistrict: bookingClientDistrict, // Initial district from booking (can be overridden by user profile)
    clientCoordinates, // Precise coordinates for home appointments
    serviceTier: (booking.serviceTier as CalendarEvent['serviceTier']) ?? null,
    travelApprovalStatus:
      (booking.travelApprovalStatus as CalendarEvent['travelApprovalStatus']) ?? null,
    travelApprovalDeadlineAt: coerceTravelDeadline(booking.travelApprovalDeadlineAt),
    travelDepositDeadlineAt: coerceTravelDeadline(booking.travelDepositDeadlineAt),
    artistTravelFee:
      typeof booking.artistTravelFee === 'number' ? booking.artistTravelFee : null,
    travelDepositAmount:
      typeof booking.travelDepositAmount === 'number' ? booking.travelDepositAmount : null,
    distanceKm: typeof booking.distanceKm === 'number' ? booking.distanceKm : null,
    servicesTotal:
      typeof booking.baseTotal === 'number'
        ? booking.baseTotal
        : typeof booking.basePrice === 'number'
          ? booking.basePrice
          : null,
    depositAmountRequired:
      typeof booking.depositAmountRequired === 'number' ? booking.depositAmountRequired : null,
    remainingAmountRequired:
      typeof booking.remainingAmountRequired === 'number'
        ? booking.remainingAmountRequired
        : null,
    grandTotal: typeof booking.grandTotal === 'number' ? booking.grandTotal : null,
  };
  
  // Log for debugging
  
  return calendarEvent;
}

function mergeBookingDocuments(
  target: BookingDocument[],
  seenIds: Set<string>,
  docs: BookingDocument[]
) {
  docs.forEach((booking) => {
    if (!booking.id || seenIds.has(booking.id)) return;
    seenIds.add(booking.id);
    target.push(booking);
  });
}

async function fetchBookingsForStylistAccount(
  stylistAccountId: string,
  providerId?: string
): Promise<BookingDocument[]> {
  const bookingsRef = collection(db, 'bookings');
  const allBookings: BookingDocument[] = [];
  const bookingIds = new Set<string>();

  for (const field of STYLIST_ID_QUERY_FIELDS) {
    try {
      const q = providerId
        ? query(
            bookingsRef,
            where('providerId', '==', providerId),
            where(field, '==', stylistAccountId)
          )
        : query(bookingsRef, where(field, '==', stylistAccountId));
      const snapshot = await getDocs(q);
      const docs = bookingsFromSnapshot(snapshot);
      mergeBookingDocuments(allBookings, bookingIds, docs);
    } catch (error) {
      console.warn(`Booking query failed for ${field}:`, error);
    }
  }

  return allBookings;
}

/**
 * Get all bookings from Firestore that match the user's ID
 * @param userId - Salon account id (`user.stylistId || user.id`)
 * @param startDate - Filter by start date
 * @param endDate - Filter by end date
 * @param providerId - Optional team member filter (`team_*`)
 */
export async function getBookingsFromFirestore(
  userId?: string,
  startDate?: Date,
  endDate?: Date,
  providerId?: string
): Promise<CalendarEvent[]> {
  try {
    if (!userId) {
      console.error('❌ CRITICAL: No userId provided - returning empty array to prevent data leak!');
      return [];
    }

    const allBookings = await fetchBookingsForStylistAccount(userId, providerId);
    
    // CRITICAL: Create map of employeeId -> providerName from booking documents
    // This will be used to show correct employee names in the calendar
    const employeeNameMap = new Map<string, string>();
    allBookings.forEach(booking => {
      const empId = resolveBookingEmployeeId(booking);
      const providerName = resolveBookingProviderName(booking);
      if (empId && providerName) {
        employeeNameMap.set(empId, providerName);
      }
    });
    
    // Convert to CalendarEvent
    let bookings = allBookings;
    
    // Sort in memory (since Firestore composite index might not exist)
    bookings.sort((a, b) => {
      if (a.date !== b.date) {
        return a.date.localeCompare(b.date);
      }
      return a.time.localeCompare(b.time);
    });
    
    // Convert to CalendarEvent
    let events = bookings.map(bookingToCalendarEvent);
    
    // Attach employeeNameMap to events so calendar component can use it
    // We'll store it on a special property that we can access later
    if (events.length > 0 && employeeNameMap.size > 0) {
      (events[0] as any).__employeeNameMap = employeeNameMap;
    }
    
    // Fetch client info from clients collection for events that have clientId
    // This avoids storing client info in bookings collection (single source of truth)
    // Fetch user info from users collection using userId from booking
    const userIds = new Set(events.map(e => e.clientId).filter(Boolean));
    const userInfoMap = new Map<
      string,
      {
        name: string;
        phone: string;
        district?: string;
        avatarUrl?: string | null;
        avatarColorIndex?: number | null;
      }
    >();
    
    const stylistIdForClients = userId;
    
    if (userIds.size > 0) {
      try {
        // doc, getDoc, and db are already imported at the top
        
        // Fetch all users in parallel
        const userPromises = Array.from(userIds).map(async (clientUserId) => {
          try {
            const userRef = doc(db, 'users', clientUserId);
            const userSnap = await getDoc(userRef);
            
            if (userSnap.exists()) {
              const userData = userSnap.data();
              const userInfo = await fetchEventUserInfo(
                clientUserId,
                stylistIdForClients,
                userData as Record<string, unknown>
              );
              userInfoMap.set(clientUserId, userInfo);
            } else {
              console.warn(`⚠️ User ${clientUserId} not found in users collection`);
            }
          } catch (error) {
            console.warn(`⚠️ Could not fetch user ${clientUserId}:`, error);
          }
        });
        
        await Promise.all(userPromises);
      } catch (error) {
        console.warn('⚠️ Could not fetch user info:', error);
      }
    }
    
    // Note: providerName is stored in bookings for quick access
    // If providerName changes, it can be updated in bookings or fetched from profile
    // For now, we use the stored providerName from bookings (it's already in bookingToCalendarEvent)
    
    // Add user info to events
    events = events.map(event => {
      if (event.clientId && userInfoMap.has(event.clientId)) {
        return applyUserInfoToEvent(event, userInfoMap.get(event.clientId)!);
      }
      return event;
    });
    
    // CRITICAL: Store employeeNameMap in ALL events so calendar component can access it
    // We'll attach it to each event as metadata so it's always available
    // This ensures the calendar component can always find the employee names
    if (employeeNameMap.size > 0) {
      events = events.map(event => {
        // Attach employeeNameMap to each event for easy access
        (event as any).__employeeNameMap = employeeNameMap;
        return event;
      });
    } else {
      console.error('❌ CRITICAL: employeeNameMap is empty! No providerName found in any booking.');
      console.error('   This means bookings are missing providerName field in Firestore.');
    }
    
    if (employeeNameMap.size === 0) {
      console.warn('⚠️ WARNING: employeeNameMap is empty! No providerName found in bookings.');
    }
    events.forEach((event, index) => {
    });
    
    return events;
  } catch (error) {
    console.error('❌ Error fetching bookings from Firestore:', error);
    // Return empty array instead of throwing to prevent app crash
    return [];
  }
}

/**
 * Subscribe to real-time updates for bookings
 * Returns an unsubscribe function that should be called when component unmounts
 */
export function subscribeToBookings(
  stylistId: string,
  onUpdate: (events: CalendarEvent[]) => void,
  onError?: (error: Error) => void,
  providerId?: string,
  isAdmin?: boolean
): Unsubscribe {
  if (!stylistId) {
    console.error('No stylistId provided for real-time subscription');
    onError?.(new Error('No stylistId provided'));
    return () => {};
  }

  const bookingsRef = collection(db, 'bookings');
  const snapshotsByField = new Map<StylistIdField, BookingDocument[]>();
  let processing = false;
  let pending = false;

  const buildQuery = (field: StylistIdField) => {
    if (isAdmin || !providerId) {
      return query(bookingsRef, where(field, '==', stylistId));
    }
    return query(
      bookingsRef,
      where('providerId', '==', providerId),
      where(field, '==', stylistId)
    );
  };

  const emitMerged = async () => {
    if (processing) {
      pending = true;
      return;
    }
    processing = true;
    try {
      const seenIds = new Set<string>();
      const allBookings: BookingDocument[] = [];
      snapshotsByField.forEach((docs) => {
        mergeBookingDocuments(allBookings, seenIds, docs);
      });

      let events = allBookings.map((booking) => bookingToCalendarEvent(booking));
      events = await enrichEventsWithUserInfo(events, stylistId);
      events = attachEmployeeNameMap(events, allBookings);
      onUpdate(events);
    } catch (processingError) {
      console.error('onSnapshot processing failed:', processingError);
      onUpdate([]);
      onError?.(processingError as Error);
    } finally {
      processing = false;
      if (pending) {
        pending = false;
        void emitMerged();
      }
    }
  };

  try {
    const failedFields = new Set<StylistIdField>();
    const unsubscribers = STYLIST_ID_QUERY_FIELDS.map((field) =>
      onSnapshot(
        buildQuery(field),
        (snapshot) => {
          failedFields.delete(field);
          snapshotsByField.set(field, bookingsFromSnapshot(snapshot));
          void emitMerged();
        },
        (error) => {
          console.error(`Real-time subscription error (${field}):`, error);
          snapshotsByField.set(field, []);
          failedFields.add(field);
          // Dual-field queries: one field (usually legacy stylistID) can be
          // denied by rules while the other still returns salon bookings.
          if (failedFields.size >= STYLIST_ID_QUERY_FIELDS.length) {
            onError?.(error);
            return;
          }
          void emitMerged();
        }
      )
    );

    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
  } catch (error) {
    console.error('Error setting up real-time subscription:', error);
    onError?.(error as Error);
    return () => {};
  }
}

/**
 * Get bookings for a specific date range
 */
export async function getBookingsForDateRange(
  startDate: Date,
  endDate: Date,
  stylistId?: string
): Promise<CalendarEvent[]> {
  return getBookingsFromFirestore(stylistId, startDate, endDate);
}

/**
 * Get all bookings (no filters)
 */
export async function getAllBookings(stylistId?: string): Promise<CalendarEvent[]> {
  return getBookingsFromFirestore(stylistId);
}

/**
 * Convert Date to time string (e.g., "10:00 AM")
 */
function formatTimeString(date: Date): string {
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
  
  if (minutes === 0) {
    return `${displayHours} ${period}`;
  } else {
    return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
  }
}

/**
 * Convert Date to date string (e.g., "2026-02-07")
 */
function formatDateString(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

/**
 * Calculate duration in minutes from start to end
 */
function calculateDurationMinutes(start: Date, end: Date): number {
  return Math.round((end.getTime() - start.getTime()) / (1000 * 60));
}

/**
 * Reschedule booking after drag-and-drop on the calendar grid.
 */
export async function rescheduleBookingInFirestore(
  bookingId: string,
  updates: { start: Date; end: Date; employeeId?: string }
): Promise<void> {
  const bookingRef = doc(db, 'bookings', bookingId);
  const existing = await getDoc(bookingRef);
  if (!existing.exists()) {
    throw new Error(`Booking not found: ${bookingId}`);
  }
  const data = existing.data();
  const rescheduleCount = resolveBookingRescheduleCount(data) + 1;
  // Customer app reads `startTime` first, so both spellings must move together.
  const payload: Record<string, unknown> = {
    date: formatDateString(updates.start),
    time: formatTimeString(updates.start),
    startTime: formatTimeString(updates.start),
    endTime: formatTimeString(updates.end),
    duration: calculateDurationMinutes(updates.start, updates.end).toString(),
    updatedAt: serverTimestamp(),
    LastRescheduledAt: serverTimestamp(),
    RescheduleCount: rescheduleCount,
    lastRescheduledAt: serverTimestamp(),
    rescheduleCount,
    bookingStatus: 'rescheduled',
  };
  if (updates.employeeId) {
    payload.providerId = updates.employeeId;
    payload.teamMemberId = updates.employeeId;
  }
  await updateDoc(bookingRef, payload);
}

/**
 * Update booking status in Firestore
 */
export async function updateBookingStatus(
  bookingId: string,
  status: BookingStatus
): Promise<void> {
  try {
    const bookingRef = doc(db, 'bookings', bookingId);
    const existing = await getDoc(bookingRef);
    if (!existing.exists()) {
      throw new Error(`Booking not found: ${bookingId}`);
    }
    const currentStatus = (existing.data()?.bookingStatus || 'confirmed') as BookingStatus;
    if (isCancellationBookingStatus(status) && isBookingCancellationLocked(currentStatus)) {
      throw new Error(BOOKING_CANCEL_FORBIDDEN_MESSAGE);
    }
    const payload: Record<string, unknown> = {
      bookingStatus: status,
      updatedAt: serverTimestamp(),
    };
    if (status === 'completed') {
      payload.completedAt = serverTimestamp();
    }
    await updateDoc(bookingRef, payload);
  } catch (error) {
    console.error('❌ Error updating booking status:', error);
    throw error;
  }
}

export type UpdateBookingFinalPriceResult = {
  bookingUpdated: boolean;
  /** True when booking had orderId and sync completed without error */
  orderSynced: boolean;
  orderSyncError?: string;
};

/**
 * Update final price for range-price bookings.
 * This is entered by stylist/provider and marks the price as updated.
 */
export async function updateBookingFinalPrice(
  bookingId: string,
  finalPrice: number
): Promise<UpdateBookingFinalPriceResult> {
  const logPrefix = '[updateBookingFinalPrice]';

  try {
    const bookingRef = doc(db, 'bookings', bookingId);
    const bookingSnap = await getDoc(bookingRef);
    if (!bookingSnap.exists()) {
      throw new Error(`Booking not found: ${bookingId}`);
    }
    const bookingData = bookingSnap.data() as Record<string, unknown>;
    const orderId =
      typeof bookingData.orderId === 'string' ? bookingData.orderId.trim() : '';

    const existingFinalPrice =
      typeof bookingData.finalPrice === 'number'
        ? bookingData.finalPrice
        : bookingData.finalPrice != null && bookingData.finalPrice !== ''
          ? Number(bookingData.finalPrice)
          : null;

    if (
      isArtistFinalPriceLocked(
        typeof bookingData.finalPriceStatus === 'string'
          ? bookingData.finalPriceStatus
          : null,
        Number.isFinite(existingFinalPrice as number) ? (existingFinalPrice as number) : null
      )
    ) {
      throw new Error(FINAL_PRICE_LOCKED_MESSAGE);
    }


    const updatedBy = auth.currentUser?.uid || null;

    await updateDoc(bookingRef, {
      finalPrice,
      finalPriceStatus: FinalPriceStatus.FINAL_PRICE_DONE_BY_ADMIN,
      finalPriceUpdatedAt: serverTimestamp(),
      finalPriceUpdatedBy: updatedBy,
      updatedAt: serverTimestamp(),
    });

    // Order rollup is owned by my-app Cloud Function `syncFinalPriceToOrder`.
    return { bookingUpdated: true, orderSynced: Boolean(orderId) };
  } catch (error) {
    console.error(`${logPrefix} ❌ Error updating booking final price`, error);
    throw error;
  }
}

/**
 * Create a new booking in Firestore
 * Note: 
 * - providerName is stored for quick access (can also be fetched from profile using providerId)
 * - clientName is NOT stored - it's fetched from clients collection when displaying (single source of truth)
 * - bookingStatus defaults to 'confirmed' (set by system)
 *
 * Field semantics (aligned with `subscribeToBookings` / `useBookings`):
 * - `stylistAccountId` → `stylistId`: same as `user.stylistId || user.id` (salon account id for queries + rules)
 * - `teamMemberId` → `providerId`: team member id (`team_*`) for calendar column + non-admin subscription filter
 * - `teamMemberId` is also stored explicitly for `resolveBookingEmployeeId`
 */
export async function createBookingInFirestore(
  event: CalendarEvent,
  stylistAccountId: string,
  teamMemberId: string,
  providerName?: string,
  options?: { firestoreOrderId?: string | null }
): Promise<string> {
  try {
    const { assertBookingsEnabled } = await import('../platform/platformSettings');
    await assertBookingsEnabled();

    const bookingsRef = collection(db, 'bookings');

    /** Real `orders/{id}` when the booking is tied to a checkout order (customer app) */
    const orderIdForBooking =
      (options?.firestoreOrderId && String(options.firestoreOrderId).trim()) ||
      (event as { orderFirestoreId?: string }).orderFirestoreId?.trim() ||
      '';

    // Convert CalendarEvent to BookingDocument format
    const bookingData = {
      providerId: teamMemberId,
      providerName: providerName || '', // Stored for quick access (can be fetched from profile if needed)
      stylistId: stylistAccountId,
      teamMemberId: teamMemberId,
      userId: event.clientId || '', // Client ID - name will be fetched from clients collection
      // Note: clientName is NOT stored here - it's fetched when displaying bookings
      date: formatDateString(event.start),
      time: formatTimeString(event.start),
      startTime: formatTimeString(event.start),
      endTime: formatTimeString(event.end),
      duration: calculateDurationMinutes(event.start, event.end).toString(),
      serviceID: event.type || event.serviceName || 'other',
      serviceName: event.serviceName || event.title || 'موعد',
      serviceNameSnapshot: event.serviceName || event.title || 'موعد', // Actual field in Firestore
      quantity: event.numberOfPeople || 1,
      serviceType: event.serviceType || null, // Add serviceType to booking
      isHomeService: event.serviceType === 'home', // Add isHomeService for backward compatibility
      bookingStatus: 'confirmed' as BookingStatus, // Default status: confirmed (set by system)
      bookingSource: 'provider_manual',
      basePrice: 0, // Will be set when payment is processed
      baseTotal: 0, // Will be set when payment is processed
      specExtraFeeTotal: 0,
      specs: event.notes ? { notes: event.notes } : null,
      orderId: orderIdForBooking,
      RescheduleCount: 0,
      LastRescheduledAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    
    
    const docRef = await addDoc(bookingsRef, bookingData);


    const orderIdToLink =
      (options?.firestoreOrderId && String(options.firestoreOrderId).trim()) ||
      (event as { orderFirestoreId?: string }).orderFirestoreId?.trim() ||
      '';
    if (orderIdToLink) {
      try {
        await linkBookingToOrderDocument(orderIdToLink, docRef.id);
      } catch (linkErr) {
        console.warn('[createBookingInFirestore] Could not link booking to order (non-fatal):', linkErr);
      }
    }

    // CRITICAL: Automatically update client's upcomingAppointment in Firestore
    // This ensures the client document always reflects the latest booking
    if (event.clientId) {
      try {
        const { clientsFirebaseApi } = await import('../clients/firebase-clients-api');
        const { getClientId } = await import('../clients/phone-utils');
        const { doc, getDoc } = await import('firebase/firestore');
        const { db } = await import('../firebase');
        
        // First, get client phone from users collection
        let clientPhone = '';
        let userName = event.clientName || '';
        let userEmail = null;
        let userCity = null;
        let userDistrict = null;
        
        try {
          const userRef = doc(db, 'users', event.clientId);
          const userSnap = await getDoc(userRef);
          if (userSnap.exists()) {
            const userData = userSnap.data();
            clientPhone =
              resolveClientPhone(userData as Record<string, unknown>) ||
              userData.phoneNumber ||
              userData.phone ||
              '';
            userName = resolveClientDisplayName(
              userData as Record<string, unknown>,
              event.clientName || null
            );
            const clientProfile = (userData as { clientProfile?: { email?: string } }).clientProfile;
            userEmail = clientProfile?.email || userData.email || null;
            userCity = userData.city || null;
            userDistrict = userData.district || userData.area || null;
          }
        } catch (userError) {
          console.warn('Could not fetch user info:', userError);
        }
        
        // If no phone found, try to get from event (if available)
        if (!clientPhone && (event as any).clientPhone) {
          clientPhone = (event as any).clientPhone;
        }
        
        if (!clientPhone) {
          console.warn('⚠️ Cannot update client: no phone number found for userId:', event.clientId);
          return docRef.id;
        }
        
        // Get clientId using stylistId and phone
        // CRITICAL: Use stylistID (salon/provider ID) not providerId (team member ID)
        const clientId = getClientId(stylistAccountId, clientPhone);
        
        // Get client to check if exists
        const client = await clientsFirebaseApi.getClient(clientId);
        
        if (client) {
          // Client exists - update upcomingAppointment
          const upcomingAppointment = {
            id: docRef.id,
            service: event.serviceName || event.title || 'موعد',
            staff: providerName || '',
            scheduledFor: event.start.toISOString(),
            status: 'confirmed' as const,
          };
          
          await clientsFirebaseApi.updateUpcomingAppointment(clientId, upcomingAppointment);
        } else {
          // Client doesn't exist - create it first, then set upcomingAppointment
          
          // Create client with upcomingAppointment
          // CRITICAL: Use stylistID (salon/provider ID) not providerId (team member ID)
          await clientsFirebaseApi.upsertClient(
            stylistAccountId, // stylistId (salon/provider ID)
            clientPhone,
            {
              name: userName,
              phone: clientPhone,
              email: userEmail,
              city: userCity,
              district: userDistrict,
            },
            event.clientId || null, // userId
            'registered' // source
          );
          
          // Now update upcomingAppointment
          const upcomingAppointment = {
            id: docRef.id,
            service: event.serviceName || event.title || 'موعد',
            staff: providerName || '',
            scheduledFor: event.start.toISOString(),
            status: 'confirmed' as const,
          };
          
          await clientsFirebaseApi.updateUpcomingAppointment(clientId, upcomingAppointment);
        }
      } catch (clientUpdateError) {
        // Don't fail the booking creation if client update fails
        console.error('⚠️ Failed to update client after booking creation:', clientUpdateError);
      }
    }
    
    return docRef.id;
  } catch (error) {
    console.error('❌ Error creating booking in Firestore:', error);
    throw error;
  }
}

export type PersonalEventPayload = {
  eventTitle: string;
  placeName: string;
  personName: string;
  start: Date;
  end: Date;
  employeeId: string;
  color: string;
};

/**
 * Personal calendar block for team members — blocks client booking slots inside working hours.
 * Not linked to orders, sales, or client profiles.
 */
export async function createPersonalEventInFirestore(
  payload: PersonalEventPayload,
  stylistAccountId: string,
  providerName?: string
): Promise<string> {
  const bookingsRef = collection(db, 'bookings');
  const title = payload.eventTitle.trim();
  const person = payload.personName.trim();
  const place = payload.placeName.trim();

  const bookingData = {
    providerId: payload.employeeId,
    providerName: providerName || '',
    stylistId: stylistAccountId,
    teamMemberId: payload.employeeId,
    userId: '',
    date: formatDateString(payload.start),
    time: formatTimeString(payload.start),
    endTime: formatTimeString(payload.end),
    duration: calculateDurationMinutes(payload.start, payload.end).toString(),
    serviceID: PERSONAL_EVENT_SERVICE_ID,
    serviceName: title,
    serviceNameSnapshot: title,
    quantity: 1,
    bookingStatus: 'confirmed' as BookingStatus,
    bookingSource: PERSONAL_EVENT_SOURCE,
    personalEventTitle: title,
    personalEventPlace: place,
    personalEventPerson: person,
    personalEventColor: resolvePersonalEventColorOption(payload.color).background,
    basePrice: 0,
    baseTotal: 0,
    specExtraFeeTotal: 0,
    orderId: '',
    RescheduleCount: 0,
    LastRescheduledAt: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const docRef = await addDoc(bookingsRef, bookingData);
  return docRef.id;
}

export async function updatePersonalEventInFirestore(
  bookingId: string,
  payload: PersonalEventPayload
): Promise<void> {
  const bookingRef = doc(db, 'bookings', bookingId);
  const existing = await getDoc(bookingRef);
  if (!existing.exists()) {
    throw new Error(`Personal event not found: ${bookingId}`);
  }
  const data = existing.data();
  const source = String(data.bookingSource || '').trim();
  if (source !== PERSONAL_EVENT_SOURCE) {
    throw new Error('Not a personal event document');
  }

  const title = payload.eventTitle.trim();
  const person = payload.personName.trim();
  const place = payload.placeName.trim();

  await updateDoc(bookingRef, {
    providerId: payload.employeeId,
    teamMemberId: payload.employeeId,
    date: formatDateString(payload.start),
    time: formatTimeString(payload.start),
    endTime: formatTimeString(payload.end),
    duration: calculateDurationMinutes(payload.start, payload.end).toString(),
    serviceName: title,
    serviceNameSnapshot: title,
    personalEventTitle: title,
    personalEventPlace: place,
    personalEventPerson: person,
    personalEventColor: resolvePersonalEventColorOption(payload.color).background,
    updatedAt: serverTimestamp(),
  });
}

export async function deletePersonalEventFromFirestore(bookingId: string): Promise<void> {
  const bookingRef = doc(db, 'bookings', bookingId);
  const existing = await getDoc(bookingRef);
  if (!existing.exists()) return;
  const data = existing.data();
  const source = String(data.bookingSource || '').trim();
  if (source !== PERSONAL_EVENT_SOURCE) {
    throw new Error('Not a personal event document');
  }
  await deleteDoc(bookingRef);
}
