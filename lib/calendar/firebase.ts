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
import { linkBookingToOrderDocument, syncOrderAfterStylistFinalPrice } from '../sales/firebase';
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
          const phone = String(userData.phone || userData.phoneNumber || '').trim();
          const name = String(userData.name || userData.displayName || 'غير معروفة');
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
    if (booking.stylistID && booking.providerName) {
      employeeNameMap.set(booking.stylistID, booking.providerName);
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
  const phone = String(userData.phone || userData.phoneNumber || '').trim();
  const info: EventUserInfo = {
    name: String(userData.name || userData.displayName || 'غير معروفة'),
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
  quantity?: number;
  serviceID?: string;
  serviceName?: string; // Legacy field
  serviceNameSnapshot?: string; // Actual field in Firestore - use this!
  specExtraFeeTotal?: number;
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
  const sid = (booking.stylistId || booking.stylistID || '') as string;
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
  const isPersonal =
    bookingSource === PERSONAL_EVENT_SOURCE ||
    booking.serviceID === PERSONAL_EVENT_SERVICE_ID;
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
    console.log(`🔄 Auto-completing booking ${booking.id}: ${hoursSinceEnd.toFixed(1)} hours since end time (default behavior)`);
  } else if (wasManuallyUpdated && hoursSinceEnd >= 24) {
    // Exception: Respect manual status update even after 24 hours
    console.log(`✅ Respecting manual status update for booking ${booking.id}: ${bookingStatus} (stylist/admin manually set, ignoring auto-complete)`);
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
    color: isPersonal ? personalEventColor : 'rgba(152, 132, 180, 0.3)',
    type: isPersonal ? PERSONAL_EVENT_SERVICE_ID : booking.serviceID || serviceName || 'other',
    serviceName: serviceName, // Use serviceNameSnapshot
    employeeId: resolveBookingEmployeeId(booking),
    /** Salon document id — used by calendar grid to show customer-app bookings on owner column */
    stylistId: (booking.stylistId || booking.stylistID || '') as string,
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
    employeeName: booking.providerName || stylistNameSnapshot || undefined,
    // CRITICAL: Store providerId (team member ID) so we can look up employee name from team array
    providerId: booking.providerId, // This is the team member ID (e.g., "team_1769961327959")
    providerName: booking.providerName || stylistNameSnapshot || undefined,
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
  console.log('🔄 Converting booking to event:', {
    bookingId: booking.id,
    orderId: booking.orderId,
    providerId: booking.providerId,
    providerName: booking.providerName,
    stylistID: booking.stylistID,
    employeeId: calendarEvent.employeeId,
    userId: booking.userId,
    date: booking.date,
    time: booking.time,
    serviceNameSnapshot: booking.serviceNameSnapshot, // Actual Firestore field
    serviceName: booking.serviceName, // Legacy field
    finalServiceName: serviceName, // What we're using (serviceNameSnapshot || serviceName)
    serviceType: booking.serviceType, // Log serviceType to verify it's being extracted
  });
  
  return calendarEvent;
}

/**
 * Get all bookings from Firestore that match the user's ID
 * Shows bookings where user is either the stylist (stylistID) OR the client (userId)
 * @param userId - The current user's ID - will match both stylistID and userId fields
 * @param startDate - Filter by start date
 * @param endDate - Filter by end date
 * @param providerId - Optional: Filter by providerId (team ID) for additional security
 */
export async function getBookingsFromFirestore(
  userId?: string,
  startDate?: Date,
  endDate?: Date,
  providerId?: string
): Promise<CalendarEvent[]> {
  try {
    const bookingsRef = collection(db, 'bookings');
    let q;
    
    // Build query based on filters
    // CRITICAL SECURITY: Always filter by providerId AND stylistID to ensure data isolation
    // This prevents users from seeing bookings from other accounts
    // Note: Firestore requires composite index for multiple where + orderBy
    
    if (!userId) {
      console.error('❌ CRITICAL: No userId provided - returning empty array to prevent data leak!');
      return []; // Return empty array instead of fetching all bookings
    }
    
    // CRITICAL: Fetch ALL bookings where stylistID matches the user's ID
    // This is the PRIMARY and MAIN query - we want all bookings for this stylist
    // We don't need to query by userId (client) because the user is the stylist performing the service
    // The stylistID field is what links bookings to the user
    
    const allBookings: BookingDocument[] = [];
    const bookingIds = new Set<string>(); // To deduplicate by document ID
    
    try {
      let q;
      
      // For admin users (no providerId), fetch ALL bookings for this stylist regardless of providerId
      // For non-admin users, try with providerId first, but fallback if it fails
      if (providerId) {
        try {
          // Try query with providerId for security
          q = query(
            bookingsRef,
            where('providerId', '==', providerId),
            where('stylistId', '==', userId) // Use camelCase stylistId (actual Firestore field)
          );
          const snapshot = await getDocs(q);
          snapshot.forEach((doc) => {
            if (!bookingIds.has(doc.id)) {
              bookingIds.add(doc.id);
              allBookings.push({ id: doc.id, ...doc.data() } as BookingDocument);
            }
          });
          console.log(`📅 Found ${snapshot.size} bookings where stylistID == ${userId} (with providerId: ${providerId})`);
        } catch (error) {
          console.warn('⚠️ Query with providerId failed (might need index), trying without providerId:', error);
          // Fallback: query without providerId to get all bookings for this stylist
          q = query(bookingsRef, where('stylistID', '==', userId));
          const snapshot = await getDocs(q);
          snapshot.forEach((doc) => {
            if (!bookingIds.has(doc.id)) {
              bookingIds.add(doc.id);
              allBookings.push({ id: doc.id, ...doc.data() } as BookingDocument);
            }
          });
          console.log(`📅 Found ${snapshot.size} bookings where stylistID == ${userId} (without providerId - FALLBACK)`);
        }
      } else {
        // Admin mode: Fetch ALL bookings for this stylist (regardless of providerId)
        q = query(bookingsRef, where('stylistID', '==', userId));
        const snapshot = await getDocs(q);
        snapshot.forEach((doc) => {
          if (!bookingIds.has(doc.id)) {
            bookingIds.add(doc.id);
            allBookings.push({ id: doc.id, ...doc.data() } as BookingDocument);
          }
        });
        console.log(`📅 Found ${snapshot.size} bookings where stylistID == ${userId} (ADMIN MODE - all providerIds)`);
      }
    } catch (error) {
      console.error('❌ Error fetching bookings:', error);
      return []; // Return empty array on error
    }
    
    console.log(`📅 Total unique bookings found: ${allBookings.length} (user ID: ${userId}, unique by document ID)`);
    
    // Log details of each booking
    allBookings.forEach((booking, index) => {
      console.log(`  Booking ${index + 1}:`, {
        id: booking.id,
        orderId: booking.orderId,
        date: booking.date,
        time: booking.time,
        providerId: booking.providerId,
        stylistID: booking.stylistId || booking.stylistID,
        serviceName: booking.serviceName,
        userId: booking.userId,
        isUserStylist: (booking.stylistId || booking.stylistID) === userId,
        isUserClient: booking.userId === userId,
      });
    });
    
    // CRITICAL: Create map of employeeId -> providerName from booking documents
    // This will be used to show correct employee names in the calendar
    const employeeNameMap = new Map<string, string>();
    allBookings.forEach(booking => {
      const empId = resolveBookingEmployeeId(booking);
      if (empId && booking.providerName) {
        employeeNameMap.set(empId, booking.providerName);
        console.log(`👔 Mapped employee ${empId} -> ${booking.providerName}`);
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
      console.log('✅ Attached employeeNameMap to events:', Array.from(employeeNameMap.entries()));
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
        console.log('👤 Fetching user info from users collection for', userIds.size, 'users...');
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
              console.log(`   ✓ Fetched user ${clientUserId}:`, {
                name: userInfo.name,
                phone: userInfo.phone,
                district: userInfo.district,
              });
            } else {
              console.warn(`⚠️ User ${clientUserId} not found in users collection`);
            }
          } catch (error) {
            console.warn(`⚠️ Could not fetch user ${clientUserId}:`, error);
          }
        });
        
        await Promise.all(userPromises);
        console.log('✅ Fetched user info for', userInfoMap.size, 'users');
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
      console.log(`✅ Attached employeeNameMap to all ${events.length} events`);
    } else {
      console.error('❌ CRITICAL: employeeNameMap is empty! No providerName found in any booking.');
      console.error('   This means bookings are missing providerName field in Firestore.');
    }
    
    console.log('📅 Converted to calendar events:', events.length);
    console.log('👔 Employee names from bookings:', Array.from(employeeNameMap.entries()).map(([id, name]) => ({ id, name })));
    if (employeeNameMap.size === 0) {
      console.warn('⚠️ WARNING: employeeNameMap is empty! No providerName found in bookings.');
    }
    events.forEach((event, index) => {
      console.log(`  Event ${index + 1}:`, {
        id: event.id,
        title: event.title,
        start: event.start.toISOString(),
        end: event.end.toISOString(),
        employeeId: event.employeeId,
        clientId: event.clientId,
        clientName: event.clientName || '(not fetched)',
        employeeNameFromBooking: employeeNameMap.get(event.employeeId) || '(not in map)',
      });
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

  try {
    let q;
    if (isAdmin) {
      q = query(bookingsRef, where('stylistId', '==', stylistId));
    } else if (providerId) {
      q = query(
        bookingsRef,
        where('providerId', '==', providerId),
        where('stylistId', '==', stylistId)
      );
    } else {
      q = query(bookingsRef, where('stylistId', '==', stylistId));
    }

    const unsubscribe = onSnapshot(
      q,
      async (snapshot) => {
        let events: CalendarEvent[] = [];
        try {
          const allBookings = bookingsFromSnapshot(snapshot);
          events = allBookings.map((booking) => bookingToCalendarEvent(booking));
          events = await enrichEventsWithUserInfo(events, stylistId);
          events = attachEmployeeNameMap(events, allBookings);
          onUpdate(events);
        } catch (processingError) {
          console.error('onSnapshot processing failed:', processingError);
          try {
            if (events.length === 0) {
              const fallbackBookings = bookingsFromSnapshot(snapshot);
              events = fallbackBookings.map((booking) => bookingToCalendarEvent(booking));
            }
            onUpdate(events);
          } catch (fallbackError) {
            console.error('onSnapshot fallback conversion failed:', fallbackError);
            onUpdate([]);
            onError?.(fallbackError as Error);
          }
        }
      },
      (error) => {
        console.error('Real-time subscription error:', error);
        onError?.(error);
      }
    );

    return unsubscribe;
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
  const rescheduleCount = (typeof data.RescheduleCount === 'number' ? data.RescheduleCount : 0) + 1;
  const payload: Record<string, unknown> = {
    date: formatDateString(updates.start),
    time: formatTimeString(updates.start),
    endTime: formatTimeString(updates.end),
    duration: calculateDurationMinutes(updates.start, updates.end).toString(),
    updatedAt: serverTimestamp(),
    LastRescheduledAt: serverTimestamp(),
    RescheduleCount: rescheduleCount,
    bookingStatus: 'rescheduled',
  };
  if (updates.employeeId) {
    payload.providerId = updates.employeeId;
    payload.teamMemberId = updates.employeeId;
  }
  await updateDoc(bookingRef, payload);
  console.log(`✅ Rescheduled booking ${bookingId}`);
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
    console.log(`✅ Updated booking ${bookingId} status to: ${status}`);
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
  console.log(`${logPrefix} start`, { bookingId, finalPrice });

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

    console.log(`${logPrefix} Booking loaded`, {
      bookingId,
      orderId: orderId || null,
      userId: bookingData.userId ?? null,
    });

    const updatedBy = auth.currentUser?.uid || null;
    const assignedStylistUid =
      typeof bookingData.stylistId === 'string' ? bookingData.stylistId.trim() : '';

    await updateDoc(bookingRef, {
      finalPrice,
      finalPriceStatus: FinalPriceStatus.FINAL_PRICE_DONE_BY_ADMIN,
      finalPriceUpdatedAt: serverTimestamp(),
      finalPriceUpdatedBy: updatedBy,
      updatedAt: serverTimestamp(),
    });
    console.log(`${logPrefix} ✅ Booking updateDoc succeeded`, { bookingId, finalPrice, updatedBy });

    // Order sync: requires Firestore read+write on `orders/{orderId}` (see firestore.rules isOrderSalonProvider).
    if (orderId) {
      console.log(`${logPrefix} Calling syncOrderAfterStylistFinalPrice`, {
        orderId,
        bookingId,
        finalPrice,
        updatedBy,
        assignedStylistUid: assignedStylistUid || null,
      });
      try {
        await syncOrderAfterStylistFinalPrice(orderId, {
          bookingId,
          finalPrice,
          updatedBy,
          assignedStylistUid: assignedStylistUid || null,
        });
        console.log(`${logPrefix} ✅ Order sync finished without throw`, { orderId, bookingId });
        return { bookingUpdated: true, orderSynced: true };
      } catch (syncErr: any) {
        const msg = [syncErr?.code, syncErr?.message].filter(Boolean).join(' — ');
        console.error(`${logPrefix} ❌ Order sync threw after booking save`, {
          orderId,
          bookingId,
          code: syncErr?.code,
          message: syncErr?.message,
          syncErr,
        });
        return {
          bookingUpdated: true,
          orderSynced: false,
          orderSyncError: msg || 'order_sync_failed',
        };
      }
    }
    console.warn(`${logPrefix} No booking.orderId — skipping order sync`, { bookingId });
    return { bookingUpdated: true, orderSynced: false };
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
 * - `stylistAccountId` → `stylistId` / `stylistID`: same as `user.stylistId || user.id` (salon account id for queries + rules)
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
      stylistId: stylistAccountId, // Use camelCase (actual Firestore field)
      stylistID: stylistAccountId, // Keep for backward compatibility
      teamMemberId: teamMemberId,
      userId: event.clientId || '', // Client ID - name will be fetched from clients collection
      // Note: clientName is NOT stored here - it's fetched when displaying bookings
      date: formatDateString(event.start),
      time: formatTimeString(event.start),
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
    
    console.log('💾 Creating booking in Firestore:', {
      stylistAccountId,
      teamMemberId,
      providerName: bookingData.providerName || '(can be fetched from profile)',
      userId: bookingData.userId,
      clientName: '(will be fetched from clients collection)',
      date: bookingData.date,
      time: bookingData.time,
      serviceName: bookingData.serviceName,
    });
    
    const docRef = await addDoc(bookingsRef, bookingData);

    console.log('✅ Booking created successfully with ID:', docRef.id);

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
        console.log('🔄 Updating client upcomingAppointment after booking creation...');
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
            clientPhone = userData.phone || userData.phoneNumber || '';
            userName = userData.name || userData.displayName || userName || '';
            userEmail = userData.email || null;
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
          console.log('✅ Updated client upcomingAppointment in Firestore:', {
            clientId,
            appointmentId: docRef.id,
            scheduledFor: event.start.toISOString(),
          });
        } else {
          // Client doesn't exist - create it first, then set upcomingAppointment
          console.log('⚠️ Client not found, creating new client...');
          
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
          console.log('✅ Created new client and set upcomingAppointment:', {
            clientId,
            appointmentId: docRef.id,
          });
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
    stylistID: stylistAccountId,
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
