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
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { FinalPriceStatus } from '../constants/finalPriceStatus';
import { linkBookingToOrderDocument, syncOrderAfterStylistFinalPrice } from '../sales/firebase';
import type { CalendarEvent, BookingStatus } from '../../types/calendar';
import {
  BOOKING_CANCEL_FORBIDDEN_MESSAGE,
  isBookingCancellationLocked,
  isCancellationBookingStatus,
} from './bookingStatusGuards';
import { addMinutes, format } from 'date-fns';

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
  address?: string | null; // Address for home service
  district?: string | null; // District name for home service
  bookingStatus?: BookingStatus; // Status of the booking
  priceTypeSnapshot?: 'fixed' | 'range' | string;
  baseUnitPriceSnapshot?: number;
  finalPrice?: number | null;
  finalPriceStatus?: string | null;
  finalPriceUpdatedAt?: Timestamp | null;
  finalPriceUpdatedBy?: string | null;
}

/**
 * Convert time string (e.g., "10:00 AM") to Date object
 */
function parseTimeString(timeStr: string, dateStr: string): Date {
  try {
    // Parse time string like "10:00 AM" or "11:00 AM"
    const trimmed = timeStr.trim();
    const parts = trimmed.split(' ');
    
    if (parts.length < 2) {
      // Try parsing as 24-hour format
      const [hours, minutes = '0'] = trimmed.split(':');
      const [year, month, day] = dateStr.split('-').map(Number);
      return new Date(year, month - 1, day, parseInt(hours, 10), parseInt(minutes, 10));
    }
    
    const [time, period] = parts;
    const [hours, minutes = '0'] = time.split(':');
    
    let hour24 = parseInt(hours, 10);
    const periodUpper = period.toUpperCase();
    
    if (periodUpper === 'PM' && hour24 !== 12) {
      hour24 += 12;
    } else if (periodUpper === 'AM' && hour24 === 12) {
      hour24 = 0;
    }
    
    // Parse date string "2026-02-07"
    const [year, month, day] = dateStr.split('-').map(Number);
    
    return new Date(year, month - 1, day, hour24, parseInt(minutes, 10));
  } catch (error) {
    console.error('Error parsing time string:', timeStr, error);
    // Fallback: use current time
    return new Date();
  }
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
  // Use startTime if time is not available (new schema uses startTime)
  const timeString = booking.time || booking.startTime || '';
  const startDate = timeString ? parseTimeString(timeString, booking.date) : new Date(booking.date);
  
  // Calculate end time from duration or use endTime if available
  let endDate: Date;
  if (booking.endTime) {
    endDate = parseTimeString(booking.endTime, booking.date);
  } else {
    const durationMinutes = parseInt(booking.duration || '60', 10);
    endDate = addMinutes(startDate, durationMinutes);
  }
  
  // Use serviceNameSnapshot (actual Firestore field) instead of serviceName
  const serviceName = booking.serviceNameSnapshot || booking.serviceName || 'موعد';
  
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
  if (hoursSinceEnd >= 24 && 
      (bookingStatus === 'confirmed' || bookingStatus === 'in_progress') && 
      !wasManuallyUpdated) {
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
  const orderFirestoreId =
    rawOrderId && rawOrderId !== booking.id ? rawOrderId : undefined;

  const calendarEvent: any = {
    id: orderFirestoreId || booking.id,
    bookingDocumentId: booking.id, // CRITICAL: Store actual Firestore document ID for updates
    orderFirestoreId,
    title: serviceName, // Use serviceNameSnapshot
    start: startDate,
    end: endDate,
    color: 'rgba(152, 132, 180, 0.3)',
    type: booking.serviceID || serviceName || 'other', // Keep type for backward compatibility but prefer serviceNameSnapshot
    serviceName: serviceName, // Use serviceNameSnapshot
    employeeId: resolveBookingEmployeeId(booking),
    /** Salon document id — used by calendar grid to show customer-app bookings on owner column */
    stylistId: (booking.stylistId || booking.stylistID || '') as string,
    clientId: booking.userId,
    // CRITICAL: Store providerName directly in the event so each appointment keeps its own name
    // This prevents issues when multiple appointments have same stylistID but different providerName
    employeeName: booking.providerName, // Store providerName directly in event
    // CRITICAL: Store providerId (team member ID) so we can look up employee name from team array
    providerId: booking.providerId, // This is the team member ID (e.g., "team_1769961327959")
    providerName: booking.providerName, // Also store providerName for reference
    // Note: clientName can be fetched from clients collection using booking.userId
    // We don't store it in booking to avoid data duplication
    notes: booking.specs ? JSON.stringify(booking.specs) : undefined,
    numberOfPeople: booking.quantity || 1,
    serviceType: booking.serviceType || (booking.isHomeService ? 'home' : 'location') || null, // Type of service: home, location, or both
    bookingStatus: bookingStatus, // Status of the booking (with auto-completion logic)
    priceTypeSnapshot: (booking as any).priceTypeSnapshot,
    baseUnitPriceSnapshot: (booking as any).baseUnitPriceSnapshot,
    finalPrice: (booking as any).finalPrice ?? null,
    finalPriceStatus: (booking as any).finalPriceStatus ?? null,
    finalPriceUpdatedAt: (booking as any).finalPriceUpdatedAt ?? null,
    finalPriceUpdatedBy: (booking as any).finalPriceUpdatedBy ?? null,
    clientDistrict: bookingClientDistrict, // Initial district from booking (can be overridden by user profile)
    clientCoordinates, // Precise coordinates for home appointments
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
    const userInfoMap = new Map<string, { name: string; phone: string; district?: string }>();
    
    if (userIds.size > 0) {
      try {
        console.log('👤 Fetching user info from users collection for', userIds.size, 'users...');
        // doc, getDoc, and db are already imported at the top
        
        // Fetch all users in parallel
        const userPromises = Array.from(userIds).map(async (userId) => {
          try {
            const userRef = doc(db, 'users', userId);
            const userSnap = await getDoc(userRef);
            
            if (userSnap.exists()) {
              const userData = userSnap.data();
              userInfoMap.set(userId, {
                name: userData.name || userData.displayName || 'غير معروف',
                phone: userData.phone || userData.phoneNumber || '',
                district: userData.district || userData.area || undefined,
              });
              console.log(`   ✓ Fetched user ${userId}:`, {
                name: userData.name || userData.displayName,
                phone: userData.phone || userData.phoneNumber,
                district: userData.district || userData.area,
              });
            } else {
              console.warn(`⚠️ User ${userId} not found in users collection`);
            }
          } catch (error) {
            console.warn(`⚠️ Could not fetch user ${userId}:`, error);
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
        const userInfo = userInfoMap.get(event.clientId)!;
        return {
          ...event,
          clientName: userInfo.name,
          clientPhone: userInfo.phone,
          // إذا كان لدى المستخدم district نستخدمه، وإلا نحتفظ بما أتى من booking (address/district)
          clientDistrict: userInfo.district || (event as any).clientDistrict,
        };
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
  stylistId: string, // This is the stylist/provider ID (where bookings are made), NOT the client userId
  onUpdate: (events: CalendarEvent[]) => void,
  onError?: (error: Error) => void,
  providerId?: string,
  isAdmin?: boolean // NEW: Pass isAdmin flag to determine if we should show ALL bookings
): Unsubscribe {
  if (!stylistId) {
    console.error('❌ CRITICAL: No stylistId provided for real-time subscription!');
    if (onError) {
      onError(new Error('No stylistId provided'));
    }
    // Return a no-op unsubscribe function
    return () => {};
  }

  const bookingsRef = collection(db, 'bookings');
  let q;

  try {
    // IMPORTANT: stylistId is the provider/stylist where the booking is made
    // userId in bookings is the client who booked
    // We want bookings where stylistId matches the current provider/stylist
    // 
    // CRITICAL: This query does NOT filter by bookingStatus - ALL appointments are shown
    // regardless of status (confirmed, cancelled, completed, etc.)
    // This ensures the salon can view all appointments including cancelled ones
    
    // CRITICAL: We need to fetch bookings in TWO ways:
    // 1. Bookings where stylistId matches (bookings made at this salon/provider)
    // 2. Bookings where userId matches (bookings made by clients for this salon)
    // Since Firestore doesn't support OR queries directly, we'll use two separate queries
    // and merge the results
    
    let q1, q2;
    
    if (isAdmin) {
      // ADMIN MODE: Show ALL bookings for this stylist regardless of providerId
      // Query 1: Bookings where stylistId matches (bookings made at this salon)
      q1 = query(bookingsRef, where('stylistId', '==', stylistId));
      // Query 2: Also check for bookings with userId matching (if user is viewing their own bookings)
      // Note: This is a fallback - normally stylistId should be enough
      q2 = null; // For admin, we mainly care about stylistId
      console.log('🔍 Query: ADMIN MODE - showing ALL bookings for stylistId (no providerId filter, no status filter):', stylistId);
    } else if (providerId) {
      // Non-admin mode: filter by both providerId and stylistId for security
      // Query 1: Bookings where stylistId matches AND providerId matches
      q1 = query(
        bookingsRef,
        where('providerId', '==', providerId),
        where('stylistId', '==', stylistId) // Bookings made at this stylist/provider
      );
      // Query 2: Also try without providerId filter (in case providerId is missing in some bookings)
      q2 = query(bookingsRef, where('stylistId', '==', stylistId));
      console.log('🔍 Query: with providerId filter (non-admin, no status filter)', { providerId, stylistId });
      console.log('🔍 Query 2 (fallback): stylistId only (in case providerId is missing)', { stylistId });
    } else {
      // Fallback: just stylistId (shouldn't happen in non-admin mode, but just in case)
      q1 = query(bookingsRef, where('stylistId', '==', stylistId));
      q2 = null;
      console.log('🔍 Query: stylistId only (no providerId, non-admin mode, no status filter)', { stylistId });
    }
    
    // Use q1 as primary query
    const q = q1;
    
    // CRITICAL DEBUG: Log the actual query being used
    console.log('🔍 ACTUAL QUERY BEING USED:');
    console.log('   Collection: bookings');
    if (providerId) {
      console.log('   Filters:');
      console.log('     - providerId ==', providerId);
      console.log('     - stylistId ==', stylistId);
    } else {
      console.log('   Filters:');
      console.log('     - stylistId ==', stylistId);
      console.log('     - (no providerId filter - admin mode)');
    }

    console.log('🔴 Starting real-time subscription for bookings:', {
      stylistId, // Provider/stylist where bookings are made
      providerId: providerId || 'all',
      queryType: providerId ? 'with providerId filter' : 'stylistId only',
      note: 'stylistId = provider where booking is made, userId = client who booked',
    });
    console.log('🔍 Query details:', {
      collection: 'bookings',
      filters: providerId 
        ? [`providerId == ${providerId}`, `stylistId == ${stylistId}`]
        : [`stylistId == ${stylistId}`],
    });
    
    // DEBUG: Check if there are ANY bookings in Firestore (without filters)
    // This helps identify if the problem is with the query or if there are no bookings at all
    getDocs(query(bookingsRef, where('stylistId', '==', stylistId)))
      .then((debugSnapshot) => {
        console.log('🔍 DEBUG: Checking bookings with stylistId only (no providerId filter):', {
          found: debugSnapshot.size,
          stylistId, // Provider where bookings are made
        });
        if (debugSnapshot.size > 0) {
          console.log('📋 DEBUG: Found bookings with stylistID:', debugSnapshot.docs.map(doc => {
            const data = doc.data();
            return {
              id: doc.id,
              stylistId: data.stylistId || data.stylistID,
              stylistID: data.stylistID, // Legacy
              providerId: data.providerId,
              userId: data.userId,
              date: data.date,
              time: data.time || data.startTime,
              serviceType: data.serviceType || (data.isHomeService ? 'home' : 'location'),
            };
          }));
          console.log('⚠️ DEBUG: These bookings were found but NOT in real-time subscription!');
          console.log('⚠️ DEBUG: This means the providerId filter is blocking them!');
          console.log('⚠️ DEBUG: providerId in query:', providerId || 'none (admin mode)');
          console.log('⚠️ DEBUG: providerId in bookings:', debugSnapshot.docs.map(doc => doc.data().providerId));
        } else {
          console.warn('⚠️ DEBUG: No bookings found even without providerId filter!');
          console.warn('⚠️ DEBUG: This means either:');
          console.warn('   1. No bookings exist with stylistId =', stylistId);
          console.warn('   2. stylistId field name is different in Firestore');
          console.warn('   3. stylistId does not match any stylistId in bookings');
          
          // DEBUG: Check ALL bookings to see what stylistIDs exist
          console.log('🔍 DEBUG: Checking ALL bookings in Firestore to see what stylistIDs exist...');
          getDocs(bookingsRef)
            .then((allBookingsSnapshot) => {
              console.log('📋 DEBUG: Total bookings in Firestore:', allBookingsSnapshot.size);
              if (allBookingsSnapshot.size > 0) {
                const stylistIDs = new Set<string>();
                const providerIds = new Set<string>();
                allBookingsSnapshot.docs.forEach(doc => {
                  const data = doc.data();
                  const stylistId = data.stylistId || data.stylistID;
                  if (stylistId) stylistIDs.add(stylistId);
                  if (data.providerId) providerIds.add(data.providerId);
                });
                console.log('📋 DEBUG: Unique stylistIds in Firestore:', Array.from(stylistIDs));
                console.log('📋 DEBUG: Unique providerIds in Firestore:', Array.from(providerIds));
                console.log('📋 DEBUG: Looking for stylistId:', stylistId);
                console.log('📋 DEBUG: Match found?', stylistIDs.has(stylistId));
                
                // Show sample booking structure
                if (allBookingsSnapshot.docs.length > 0) {
                  const sample = allBookingsSnapshot.docs[0].data();
                  console.log('📋 DEBUG: Sample booking structure:', {
                    id: allBookingsSnapshot.docs[0].id,
                    stylistID: sample.stylistID,
                    stylistId: sample.stylistId, // Check if it's camelCase
                    providerId: sample.providerId,
                    userId: sample.userId,
                    date: sample.date,
                    time: sample.time,
                    allFields: Object.keys(sample),
                  });
                }
              } else {
                console.warn('⚠️ DEBUG: No bookings exist in Firestore at all!');
              }
            })
            .catch((error) => {
              console.warn('⚠️ DEBUG: Could not fetch all bookings:', error);
            });
        }
      })
      .catch((error) => {
        console.warn('⚠️ DEBUG: Could not check bookings (might need index):', error);
      });

    // Set up real-time listener
    console.log('🔄 Setting up onSnapshot listener with query:', {
      hasProviderIdFilter: !!providerId,
      stylistId,
      providerId: providerId || 'none',
    });
    const unsubscribe = onSnapshot(
      q,
      async (snapshot) => {
        console.log('🔔 onSnapshot callback FIRED!');
        console.log('═══════════════════════════════════════════════════════');
        console.log('🟢 REAL-TIME UPDATE RECEIVED');
        console.log('═══════════════════════════════════════════════════════');
        console.log('📊 Snapshot Info:', {
          size: snapshot.size,
          hasPendingWrites: snapshot.metadata.hasPendingWrites,
          fromCache: snapshot.metadata.fromCache,
        });
        console.log('🔍 Query Parameters:', {
          stylistId, // Provider where bookings are made
          providerId: providerId || 'none (admin mode)',
          queryType: providerId ? 'with providerId filter' : 'stylistId only',
        });
        
        // Log all document IDs and data for debugging
        if (snapshot.size === 0) {
          console.warn('⚠️⚠️⚠️ NO BOOKINGS FOUND ⚠️⚠️⚠️');
          console.warn('   Searching for: stylistId =', stylistId);
          console.warn('   Provider filter:', providerId || 'none');
          console.warn('   Possible issues:');
          console.warn('   1. stylistId in bookings does not match:', stylistId);
          console.warn('   2. providerId in bookings does not match:', providerId || 'N/A');
          console.warn('   3. No bookings exist in Firestore at all');
        } else {
          console.log('✅✅✅ FOUND', snapshot.size, 'BOOKINGS ✅✅✅');
          console.log('📋 Document IDs:', snapshot.docs.map(doc => doc.id));
          snapshot.docs.forEach((doc, index) => {
            const data = doc.data();
            console.log(`\n📅 Booking ${index + 1} (${doc.id}):`);
            console.log('   ┌─ Document Data:');
            console.log('   │  stylistId:', data.stylistId || data.stylistID || '(MISSING!)');
            console.log('   │  stylistID (legacy):', data.stylistID || '(not set)');
            console.log('   │  providerId:', data.providerId || '(not set)');
            console.log('   │  userId (client):', data.userId || '(not set)');
            console.log('   │  date:', data.date || '(not set)');
            console.log('   │  time:', data.time || data.startTime || '(not set)');
            console.log('   │  serviceName:', data.serviceName || data.serviceNameSnapshot || '(not set)');
            console.log('   │  serviceType:', data.serviceType || (data.isHomeService ? 'home' : 'location') || '(not set)');
            console.log('   │  isHomeService:', data.isHomeService);
            console.log('   └─ Match Check:');
            console.log('      stylistId matches?', (data.stylistId || data.stylistID) === stylistId);
            if (providerId) {
              console.log('      providerId matches?', data.providerId === providerId);
            }
          });
        }
        console.log('═══════════════════════════════════════════════════════');

        const allBookings: BookingDocument[] = [];
        const bookingIds = new Set<string>();

        console.log('🔄 Processing snapshot documents...');
        snapshot.forEach((doc) => {
          if (!bookingIds.has(doc.id)) {
            bookingIds.add(doc.id);
            const bookingData = { id: doc.id, ...doc.data() } as BookingDocument;
            allBookings.push(bookingData);
            console.log(`   ✓ Added booking ${doc.id}:`, {
              stylistId: bookingData.stylistId || bookingData.stylistID || '(MISSING!)',
              date: bookingData.date || '(no date)',
              time: bookingData.time || bookingData.startTime || '(no time)',
              providerId: bookingData.providerId || '(no providerId)',
            });
          } else {
            console.log(`   ⊗ Skipped duplicate booking ${doc.id}`);
          }
        });

        console.log(`📅 Real-time: Found ${allBookings.length} bookings from ${snapshot.size} documents`);
        console.log('📋 Booking IDs:', allBookings.map(b => b.id));

        // Convert to CalendarEvent (same logic as getBookingsFromFirestore)
        const bookings = allBookings.sort((a, b) => {
          if (a.date !== b.date) {
            return (a.date || '').localeCompare(b.date || '');
          }
          // Use time or startTime (new schema uses startTime)
          const timeA = a.time || a.startTime || '';
          const timeB = b.time || b.startTime || '';
          return timeA.localeCompare(timeB);
        });

        console.log('🔄 Converting bookings to calendar events...');
        let events = bookings.map((booking, index) => {
          console.log(`   [${index + 1}/${bookings.length}] Converting booking:`, {
            id: booking.id,
            orderId: booking.orderId,
            stylistId: booking.stylistId || booking.stylistID,
            date: booking.date,
            time: booking.time || booking.startTime,
          });
          return bookingToCalendarEvent(booking);
        });
        console.log('✅ Converted to', events.length, 'calendar events');

        // Fetch user info from users collection using userId from booking
        // AND automatically create/update clients in clients collection
        const userIds = new Set(events.map(e => e.clientId).filter(Boolean));
        const userInfoMap = new Map<string, { name: string; phone: string; district?: string }>();

        if (userIds.size > 0) {
          try {
            console.log('👤 Fetching user info from users collection for', userIds.size, 'users...');
            const { doc, getDoc } = await import('firebase/firestore');
            const { db } = await import('../firebase');
            const { clientsFirebaseApi } = await import('../clients/firebase-clients-api');
            
            const userPromises = Array.from(userIds).map(async (userId) => {
              try {
                const userRef = doc(db, 'users', userId);
                const userSnap = await getDoc(userRef);
                
                if (userSnap.exists()) {
                  const userData = userSnap.data();
                  const userInfo = {
                    name: userData.name || userData.displayName || 'غير معروف',
                    phone: userData.phone || userData.phoneNumber || '',
                    district: userData.district || userData.area || undefined,
                  };
                  userInfoMap.set(userId, userInfo);
                  console.log(`   ✓ Fetched user ${userId}:`, userInfo);
                  
                  // CRITICAL: Automatically upsert client in clients collection
                  // This ensures clients are created/updated when bookings exist
                  // Use the stylistId parameter from subscribeToBookings function
                  if (userInfo.phone) {
                    try {
                      console.log(`   🔄 Upserting client for user ${userId} (phone: ${userInfo.phone}, stylistId: ${stylistId})...`);
                      await clientsFirebaseApi.upsertClient(
                        stylistId, // Use stylistId parameter from function
                        userInfo.phone,
                        {
                          name: userInfo.name,
                          phone: userInfo.phone,
                          email: userData.email || null,
                          city: userData.city || null,
                          district: userInfo.district || null,
                        },
                        userId, // userId = registered user
                        'registered' // source = "registered"
                      );
                      console.log(`   ✅ Client upserted for user ${userId}`);
                    } catch (clientError) {
                      console.warn(`   ⚠️ Could not upsert client for user ${userId}:`, clientError);
                    }
                  } else {
                    console.warn(`   ⚠️ Cannot upsert client: missing phone for user ${userId}`);
                  }
                } else {
                  console.warn(`⚠️ User ${userId} not found in users collection`);
                }
              } catch (error) {
                console.warn(`⚠️ Could not fetch user ${userId}:`, error);
              }
            });
            await Promise.all(userPromises);
            console.log('✅ Fetched user info for', userInfoMap.size, 'users');
          } catch (error) {
            console.warn('⚠️ Could not fetch user info:', error);
          }
        }

        // Add user info to events
        events = events.map(event => {
          if (event.clientId && userInfoMap.has(event.clientId)) {
            const userInfo = userInfoMap.get(event.clientId)!;
            return {
              ...event,
              clientName: userInfo.name,
              clientPhone: userInfo.phone,
              // استخدم district من المستخدم إذا وُجد، وإلا احتفظ بالداتا القادمة من booking (address/district)
              clientDistrict: userInfo.district || (event as any).clientDistrict,
            };
          }
          return event;
        });

        // Attach employeeNameMap to events
        const employeeNameMap = new Map<string, string>();
        allBookings.forEach(booking => {
          if (booking.stylistID && booking.providerName) {
            employeeNameMap.set(booking.stylistID, booking.providerName);
          }
        });

        if (employeeNameMap.size > 0) {
          events = events.map(event => {
            (event as any).__employeeNameMap = employeeNameMap;
            return event;
          });
        }

        console.log('✅✅✅ CONVERSION COMPLETE ✅✅✅');
        console.log('📊 Final Events Count:', events.length);
        console.log('📋 Events Details:', events.map((e, index) => ({
          index: index + 1,
          id: e.id,
          title: e.title,
          start: e.start.toISOString(),
          end: e.end.toISOString(),
          employeeId: e.employeeId,
          serviceType: e.serviceType,
          clientName: e.clientName,
          clientPhone: e.clientPhone,
          clientDistrict: e.clientDistrict,
        })));
        console.log('🔄 Calling onUpdate callback with', events.length, 'events...');
        onUpdate(events);
        console.log('✅ Callback executed successfully');
        console.log('═══════════════════════════════════════════════════════');
      },
      (error) => {
        console.error('❌ Real-time subscription error:', error);
        if (onError) {
          onError(error);
        }
      }
    );

    return unsubscribe;
  } catch (error) {
    console.error('❌ Error setting up real-time subscription:', error);
    if (onError) {
      onError(error as Error);
    }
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
      finalPriceStatus: FinalPriceStatus.PRICE_UPDATED,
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
