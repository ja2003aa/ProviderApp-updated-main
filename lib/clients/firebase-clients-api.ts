/**
 * Clients API using Firestore
 * Manages client data in Firestore 'clients' collection
 * 
 * Schema:
 * - Deterministic ID: ${stylistId}_${phoneE164}
 * - Required: stylistId, phoneE164, nameSnapshot, userId (nullable), source
 * - Manual clients: userId=null, source="manual"
 * - Registered clients: userId=auth.uid, source="registered"
 */

import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  updateDoc,
  query,
  where,
  orderBy,
  Timestamp,
  serverTimestamp
} from 'firebase/firestore';
import { db } from '../firebase';
import type { ClientProfile, ClientListQuery, ClientVisit, ClientAppointment } from './types';
import { normalizeToE164, getClientId } from './phone-utils';
import {
  ensureClientAvatarColorIndex,
  hydrateClientAvatarColors,
} from '../avatar/clientAvatarFirestore';
import { hydrateClientAvatarUrls } from '../avatar/clientAvatarService';
import { normalizeAvatarColorIndex, pickRandomAvatarColorIndex } from '../avatar/personAvatar';
import { buildClientChatId } from '../chat/bookingChatService';

/**
 * Client document structure in Firestore
 */
interface ClientDocument {
  stylistId: string; // Provider/salon ID (required)
  phoneE164: string; // Normalized phone in E164 format (required)
  nameSnapshot: string; // Cached name (required)
  userId: string | null; // User ID from users collection (nullable)
  source: 'manual' | 'registered'; // How this client was created
  
  // Optional fields
  email?: string | null;
  city?: string | null;
  district?: string | null;
  tags?: string[];
  notes?: Array<{
    id: string;
    author: string;
    content: string;
    createdAt: Timestamp;
  }>;
  allergies?: string[];
  preferences?: string[];
  lastVisit?: {
    id: string;
    service: string;
    staff: string;
    date: Timestamp;
    total: number;
  } | null;
  visitHistory?: Array<{
    id: string;
    service: string;
    staff: string;
    date: Timestamp;
    total: number;
  }>;
  upcomingAppointment?: {
    id: string;
    service: string;
    staff: string;
    scheduledFor: Timestamp;
    status: 'confirmed' | 'pending' | 'cancelled';
  } | null;
  loyaltyPoints?: number;
  totalVisits: number;
  totalMoneySpent: number;
  averageTicket?: number | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  birthDate?: string | null;
  employeeId?: string | null; // Link to expert/employee who owns this client
  isBlocked?: boolean;
  blockedBy?: string | null;
  blockedAt?: Timestamp | null;
  avatarColorIndex?: number;
}

/**
 * Convert Firestore document to ClientProfile
 */
function clientDocToProfile(docId: string, docData: ClientDocument): ClientProfile {
  return {
    id: docId, // Use deterministic ID
    name: docData.nameSnapshot,
    phone: docData.phoneE164, // Store E164 format, but display can format it
    email: docData.email || null,
    city: docData.city || null,
    district: docData.district || null,
    tags: (docData.tags || []) as any[],
    notes: (docData.notes || []).map(note => ({
      id: note.id,
      author: note.author,
      content: note.content,
      createdAt: note.createdAt.toDate().toISOString(),
    })),
    allergies: docData.allergies || [],
    preferences: docData.preferences || [],
    lastVisit: docData.lastVisit ? {
      id: docData.lastVisit.id,
      service: docData.lastVisit.service,
      staff: docData.lastVisit.staff,
      date: docData.lastVisit.date.toDate().toISOString(),
      total: docData.lastVisit.total,
    } : null,
    visitHistory: (docData.visitHistory || []).map(visit => ({
      id: visit.id,
      service: visit.service,
      staff: visit.staff,
      date: visit.date.toDate().toISOString(),
      total: visit.total,
    })),
    upcomingAppointment: docData.upcomingAppointment ? {
      id: docData.upcomingAppointment.id,
      service: docData.upcomingAppointment.service,
      staff: docData.upcomingAppointment.staff,
      scheduledFor: docData.upcomingAppointment.scheduledFor.toDate().toISOString(),
      status: docData.upcomingAppointment.status,
    } : null,
    loyaltyPoints: docData.loyaltyPoints || 0,
    totalVisits: docData.totalVisits || 0,
    totalMoneySpent: docData.totalMoneySpent || 0,
    averageTicket: docData.averageTicket || null,
    createdAt: docData.createdAt.toDate().toISOString(),
    birthDate: docData.birthDate || null,
    employeeId: docData.employeeId || null,
    isBlocked: docData.isBlocked || false,
    blockedBy: docData.blockedBy || null,
    blockedAt: docData.blockedAt ? docData.blockedAt.toDate().toISOString() : null,
    avatarColorIndex: normalizeAvatarColorIndex(docData.avatarColorIndex),
    userId: docData.userId || null,
    source: docData.source,
    stylistId: docData.stylistId,
  } as ClientProfile;
}

const CANCELLED_BOOKING_STATUSES = new Set([
  'cancelled_by_user',
  'cancelled_by_provider',
]);

/** Provider manual bookings store `clients/{stylistId_phone}` in userId — not app users. */
function isProviderManualBookingUserId(userId: string, stylistId: string): boolean {
  return userId.startsWith(`${stylistId}_`);
}

function applyClientListFilters(
  clients: ClientProfile[],
  queryParams: ClientListQuery
): ClientProfile[] {
  const { query: search = '', tag = 'all' } = queryParams;
  const normalized = search.trim().toLowerCase();
  let results = clients;

  if (normalized.length > 0) {
    results = results.filter((client) => {
      const haystack = [
        client.name,
        client.phone,
        client.city ?? '',
        client.district ?? '',
        client.tags.join(' '),
        client.notes.map((n) => n.content).join(' '),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalized);
    });
  }

  if (tag !== 'all') {
    if (tag === 'new' || tag === 'active' || tag === 'at_risk' || tag === 'dormant') {
      // lifecycle filter not implemented for Firestore list yet
    } else {
      results = results.filter((client) => client.tags.includes(tag));
    }
  }

  return results;
}

/**
 * Clients API using Firestore
 */
export const clientsFirebaseApi = {
  /**
   * List all clients for a specific stylist/salon
   * @param stylistId - Provider/salon ID
   */
  async listClients(stylistId: string, queryParams: ClientListQuery = {}): Promise<ClientProfile[]> {
    try {
      if (!stylistId) {
        throw new Error('stylistId is required');
      }

      const clientsRef = collection(db, 'clients');
      console.log('👤 listClients(): loading clients for stylistId:', stylistId);

      // Primary query: by stylistId field (new schema) WITHOUT orderBy to avoid composite index
      let snapshot = await getDocs(
        query(
          clientsRef,
          where('stylistId', '==', stylistId)
        )
      );

      // Fallback: if no documents found (old data created before stylistId field was added),
      // load all clients and filter by ID prefix `${stylistId}_`
      if (snapshot.empty) {
        console.warn('⚠️ listClients(): no clients found with stylistId field. Falling back to ID-prefix scan.');
        const allSnapshot = await getDocs(clientsRef);
        const docsForStylist = allSnapshot.docs.filter((docSnap) =>
          docSnap.id.startsWith(`${stylistId}_`)
        );
        console.log('🔍 Fallback found', docsForStylist.length, 'clients by ID prefix');

        let clients: ClientProfile[] = [];
        docsForStylist.forEach((docSnap: any) => {
          const data = docSnap.data() as ClientDocument;
          clients.push(clientDocToProfile(docSnap.id, data));
        });

        // Sort by nameSnapshot in memory
        clients.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'));
        console.log('✅ listClients(): returning', clients.length, 'clients (fallback path)');
        return hydrateClientAvatarUrls(
          await hydrateClientAvatarColors(applyClientListFilters(clients, queryParams))
        );
      }
      
      let clients: ClientProfile[] = [];
      snapshot.docs.forEach((docSnap: any) => {
        const data = docSnap.data() as ClientDocument;
        clients.push(clientDocToProfile(docSnap.id, data));
      });

      clients.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'));
      return hydrateClientAvatarUrls(
        await hydrateClientAvatarColors(applyClientListFilters(clients, queryParams))
      );
    } catch (error) {
      console.error('Error listing clients:', error);
      throw error;
    }
  },

  /**
   * List clients who booked via the customer app (Firestore `bookings.userId` = auth uid).
   * Excludes provider manual bookings and demo/manual `clients` rows without app bookings.
   */
  async listClientsFromClientAppBookings(
    stylistId: string,
    queryParams: ClientListQuery = {}
  ): Promise<ClientProfile[]> {
    if (!stylistId) {
      throw new Error('stylistId is required');
    }

    const bookingsRef = collection(db, 'bookings');
    const snapshot = await getDocs(
      query(bookingsRef, where('stylistId', '==', stylistId))
    );

    const userIds = new Set<string>();
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as {
        userId?: string;
        bookingStatus?: string;
      };
      const uid = (data.userId || '').trim();
      if (!uid || isProviderManualBookingUserId(uid, stylistId)) {
        return;
      }
      if (data.bookingStatus && CANCELLED_BOOKING_STATUSES.has(data.bookingStatus)) {
        return;
      }
      userIds.add(uid);
    });

    console.log(
      '👤 listClientsFromClientAppBookings():',
      userIds.size,
      'unique app users for stylistId',
      stylistId
    );

    const profiles: ClientProfile[] = [];

    for (const userId of userIds) {
      try {
        const userRef = doc(db, 'users', userId);
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
          console.warn('⚠️ Booking userId not in users collection:', userId);
          continue;
        }
        const userData = userSnap.data();
        const phone = String(userData.phone || userData.phoneNumber || '').trim();
        if (!phone) {
          console.warn('⚠️ App user missing phone:', userId);
          continue;
        }

        const profile = await this.upsertClient(
          stylistId,
          phone,
          {
            name:
              userData.name ||
              userData.displayName ||
              'عميلة',
            phone,
            email: userData.email || null,
            city: userData.city || null,
            district: userData.district || userData.area || null,
          },
          userId,
          'registered'
        );
        profiles.push(profile);
      } catch (err) {
        console.warn('⚠️ Could not resolve client for booking user:', userId, err);
      }
    }

    profiles.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'));
    return hydrateClientAvatarUrls(
      await hydrateClientAvatarColors(applyClientListFilters(profiles, queryParams))
    );
  },

  /**
   * Get a single client by ID (deterministic ID)
   */
  async getClient(clientId: string): Promise<ClientProfile | null> {
    try {
      const clientRef = doc(db, 'clients', clientId);
      const clientSnap = await getDoc(clientRef);

      if (!clientSnap.exists()) {
        return null;
      }

      const data = clientSnap.data() as ClientDocument;
      return clientDocToProfile(clientSnap.id, data);
    } catch (error) {
      console.error('Error getting client:', error);
      throw error;
    }
  },

  /**
   * Upsert a client (create or update)
   * When salon adds client manually: userId=null, source="manual"
   * When registered user books: userId=auth.uid, source="registered", update nameSnapshot from users doc
   * 
   * @param stylistId - Provider/salon ID
   * @param phone - Phone number (will be normalized to E164)
   * @param clientData - Client data
   * @param userId - User ID if this is a registered user (nullable)
   * @param source - "manual" or "registered"
   */
  async upsertClient(
    stylistId: string,
    phone: string,
    clientData: Partial<ClientProfile>,
    userId: string | null = null,
    source: 'manual' | 'registered' = 'manual'
  ): Promise<ClientProfile> {
    try {
      if (!stylistId) {
        throw new Error('stylistId is required');
      }
      if (!phone) {
        throw new Error('phone is required');
      }

      const phoneE164 = normalizeToE164(phone);
      const clientId = getClientId(stylistId, phone);
      const clientRef = doc(db, 'clients', clientId);
      
      console.log('🔄 Upserting client:', {
        clientId,
        stylistId,
        phoneE164,
        phone,
        userId,
        source,
      });

      // Check if client already exists
      const existing = await getDoc(clientRef);
      const existingData = existing.exists() ? (existing.data() as ClientDocument) : null;
      const existingColor = normalizeAvatarColorIndex(existingData?.avatarColorIndex);

      let chatColor: number | null = null;
      if (userId) {
        try {
          const chatSnap = await getDoc(doc(db, 'bookingChats', buildClientChatId(stylistId, userId)));
          if (chatSnap.exists()) {
            chatColor = normalizeAvatarColorIndex(
              (chatSnap.data() as Record<string, unknown>).clientAvatarColorIndex
            );
          }
        } catch {
          chatColor = null;
        }
      }

      const avatarColorIndex =
        existingColor ??
        chatColor ??
        (existing.exists()
          ? await ensureClientAvatarColorIndex(clientId)
          : pickRandomAvatarColorIndex());

      // Determine nameSnapshot
      let nameSnapshot = clientData.name || '';
      
      // If registered user and we have userId, try to get name from users collection
      if (userId && source === 'registered') {
        try {
          const userRef = doc(db, 'users', userId);
          const userSnap = await getDoc(userRef);
          if (userSnap.exists()) {
            const userData = userSnap.data();
            nameSnapshot = userData.name || userData.displayName || nameSnapshot || '';
          }
        } catch (error) {
          console.warn('Could not fetch user name from users collection:', error);
        }
      }

      // If client exists, merge data; otherwise create new
      const docData: Partial<ClientDocument> = {
        stylistId,
        phoneE164,
        nameSnapshot: nameSnapshot || (existingData?.nameSnapshot || ''),
        userId: userId || existingData?.userId || null,
        source: source || existingData?.source || 'manual',
        email: clientData.email ?? existingData?.email ?? null,
        city: clientData.city ?? existingData?.city ?? null,
        district: clientData.district ?? existingData?.district ?? null,
        tags: clientData.tags || existingData?.tags || [],
        notes: (clientData.notes || existingData?.notes || []).map(note => ({
          id: note.id,
          author: note.author,
          content: note.content,
          createdAt: Timestamp.fromDate(new Date(note.createdAt)),
        })),
        allergies: clientData.allergies || existingData?.allergies || [],
        preferences: clientData.preferences || existingData?.preferences || [],
        lastVisit: existingData?.lastVisit || null,
        visitHistory: existingData?.visitHistory || [],
        upcomingAppointment: null,
        loyaltyPoints: existingData?.loyaltyPoints || 0,
        totalVisits: existingData?.totalVisits || 0,
        totalMoneySpent: existingData?.totalMoneySpent || 0,
        averageTicket: existingData?.averageTicket || null,
        birthDate: clientData.birthDate ?? existingData?.birthDate ?? null,
        employeeId: clientData.employeeId ?? existingData?.employeeId ?? null,
        isBlocked: existingData?.isBlocked || false,
        blockedBy: existingData?.blockedBy || null,
        blockedAt: existingData?.blockedAt || null,
        avatarColorIndex,
        updatedAt: serverTimestamp(),
      };

      // Set createdAt only if new client
      if (!existing.exists()) {
        docData.createdAt = serverTimestamp();
      }

      await setDoc(clientRef, docData, { merge: true });
      console.log('✅ Client upserted to Firestore:', {
        clientId,
        stylistId,
        phoneE164,
        nameSnapshot: docData.nameSnapshot,
        userId: docData.userId,
        source: docData.source,
      });

      // Return the upserted client
      const updated = await getDoc(clientRef);
      const data = updated.data() as ClientDocument;
      const profile = clientDocToProfile(updated.id, data);
      console.log('📋 Returning client profile:', {
        id: profile.id,
        name: profile.name,
        phone: profile.phone,
      });
      return profile;
    } catch (error) {
      console.error('Error upserting client:', error);
      throw error;
    }
  },

  /**
   * Update an existing client
   */
  async updateClient(clientId: string, updates: Partial<ClientProfile>): Promise<void> {
    try {
      const clientRef = doc(db, 'clients', clientId);
      
      const updateData: Partial<ClientDocument> = {
        updatedAt: serverTimestamp(),
      };

      if (updates.name !== undefined) {
        updateData.nameSnapshot = updates.name;
      }
      if (updates.email !== undefined) {
        updateData.email = updates.email;
      }
      if (updates.city !== undefined) {
        updateData.city = updates.city;
      }
      if (updates.district !== undefined) {
        updateData.district = updates.district;
      }
      if (updates.tags !== undefined) {
        updateData.tags = updates.tags;
      }
      if (updates.allergies !== undefined) {
        updateData.allergies = updates.allergies;
      }
      if (updates.preferences !== undefined) {
        updateData.preferences = updates.preferences;
      }
      if (updates.birthDate !== undefined) {
        updateData.birthDate = updates.birthDate;
      }
      if (updates.notes !== undefined) {
        updateData.notes = updates.notes.map(note => ({
          id: note.id,
          author: note.author,
          content: note.content,
          createdAt: Timestamp.fromDate(new Date(note.createdAt)),
        }));
      }

      await updateDoc(clientRef, updateData);
    } catch (error) {
      console.error('Error updating client:', error);
      throw error;
    }
  },

  /**
   * Add a visit to client's history and update stats
   */
  async addVisit(clientId: string, visit: ClientVisit): Promise<void> {
    try {
      const clientRef = doc(db, 'clients', clientId);
      const clientSnap = await getDoc(clientRef);

      if (!clientSnap.exists()) {
        throw new Error('العميلة غير موجودة');
      }

      const data = clientSnap.data() as ClientDocument;
      const visitHistory = data.visitHistory || [];
      
      // Add new visit
      visitHistory.push({
        id: visit.id,
        service: visit.service,
        staff: visit.staff,
        date: Timestamp.fromDate(new Date(visit.date)),
        total: visit.total,
      });

      // Update stats
      const totalVisits = visitHistory.length;
      const totalMoneySpent = visitHistory.reduce((sum, v) => sum + v.total, 0);
      const averageTicket = totalVisits > 0 ? totalMoneySpent / totalVisits : null;
      const lastVisit = visitHistory[visitHistory.length - 1];

      await updateDoc(clientRef, {
        visitHistory,
        lastVisit,
        totalVisits,
        totalMoneySpent,
        averageTicket,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      console.error('Error adding visit:', error);
      throw error;
    }
  },

  /**
   * Update upcoming appointment
   */
  async updateUpcomingAppointment(clientId: string, appointment: ClientAppointment | null): Promise<void> {
    try {
      const clientRef = doc(db, 'clients', clientId);
      
      await updateDoc(clientRef, {
        upcomingAppointment: appointment ? {
          id: appointment.id,
          service: appointment.service,
          staff: appointment.staff,
          scheduledFor: Timestamp.fromDate(new Date(appointment.scheduledFor)),
          status: appointment.status,
        } : null,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      console.error('Error updating upcoming appointment:', error);
      throw error;
    }
  },
};
