"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.clientsFirebaseApi = void 0;
const firestore_1 = require("firebase/firestore");
const firebase_1 = require("../firebase");
const phone_utils_1 = require("./phone-utils");
/**
 * Convert Firestore document to ClientProfile
 */
function clientDocToProfile(docId, docData) {
    return {
        id: docId, // Use deterministic ID
        name: docData.nameSnapshot,
        phone: docData.phoneE164, // Store E164 format, but display can format it
        email: docData.email || null,
        city: docData.city || null,
        district: docData.district || null,
        tags: (docData.tags || []),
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
        // Store additional metadata
        userId: docData.userId || null,
        source: docData.source,
        stylistId: docData.stylistId,
    };
}
const CANCELLED_BOOKING_STATUSES = new Set([
    'cancelled_by_user',
    'cancelled_by_provider',
]);
/** Provider manual bookings store `clients/{stylistId_phone}` in userId — not app users. */
function isProviderManualBookingUserId(userId, stylistId) {
    return userId.startsWith(`${stylistId}_`);
}
function applyClientListFilters(clients, queryParams) {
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
        }
        else {
            results = results.filter((client) => client.tags.includes(tag));
        }
    }
    return results;
}
/**
 * Clients API using Firestore
 */
exports.clientsFirebaseApi = {
    /**
     * List all clients for a specific stylist/salon
     * @param stylistId - Provider/salon ID
     */
    async listClients(stylistId, queryParams = {}) {
        try {
            if (!stylistId) {
                throw new Error('stylistId is required');
            }
            const clientsRef = (0, firestore_1.collection)(firebase_1.db, 'clients');
            console.log('👤 listClients(): loading clients for stylistId:', stylistId);
            // Primary query: by stylistId field (new schema) WITHOUT orderBy to avoid composite index
            let snapshot = await (0, firestore_1.getDocs)((0, firestore_1.query)(clientsRef, (0, firestore_1.where)('stylistId', '==', stylistId)));
            // Fallback: if no documents found (old data created before stylistId field was added),
            // load all clients and filter by ID prefix `${stylistId}_`
            if (snapshot.empty) {
                console.warn('⚠️ listClients(): no clients found with stylistId field. Falling back to ID-prefix scan.');
                const allSnapshot = await (0, firestore_1.getDocs)(clientsRef);
                const docsForStylist = allSnapshot.docs.filter((docSnap) => docSnap.id.startsWith(`${stylistId}_`));
                console.log('🔍 Fallback found', docsForStylist.length, 'clients by ID prefix');
                let clients = [];
                docsForStylist.forEach((docSnap) => {
                    const data = docSnap.data();
                    clients.push(clientDocToProfile(docSnap.id, data));
                });
                // Sort by nameSnapshot in memory
                clients.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'));
                console.log('✅ listClients(): returning', clients.length, 'clients (fallback path)');
                return clients;
            }
            let clients = [];
            snapshot.docs.forEach((docSnap) => {
                const data = docSnap.data();
                clients.push(clientDocToProfile(docSnap.id, data));
            });
            clients.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'));
            return applyClientListFilters(clients, queryParams);
        }
        catch (error) {
            console.error('Error listing clients:', error);
            throw error;
        }
    },
    /**
     * List clients who booked via the customer app (Firestore `bookings.userId` = auth uid).
     * Excludes provider manual bookings and demo/manual `clients` rows without app bookings.
     */
    async listClientsFromClientAppBookings(stylistId, queryParams = {}) {
        if (!stylistId) {
            throw new Error('stylistId is required');
        }
        const bookingsRef = (0, firestore_1.collection)(firebase_1.db, 'bookings');
        const snapshot = await (0, firestore_1.getDocs)((0, firestore_1.query)(bookingsRef, (0, firestore_1.where)('stylistId', '==', stylistId)));
        const userIds = new Set();
        snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            const uid = (data.userId || '').trim();
            if (!uid || isProviderManualBookingUserId(uid, stylistId)) {
                return;
            }
            if (data.bookingStatus && CANCELLED_BOOKING_STATUSES.has(data.bookingStatus)) {
                return;
            }
            userIds.add(uid);
        });
        console.log('👤 listClientsFromClientAppBookings():', userIds.size, 'unique app users for stylistId', stylistId);
        const profiles = [];
        for (const userId of userIds) {
            try {
                const userRef = (0, firestore_1.doc)(firebase_1.db, 'users', userId);
                const userSnap = await (0, firestore_1.getDoc)(userRef);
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
                const profile = await this.upsertClient(stylistId, phone, {
                    name: userData.name ||
                        userData.displayName ||
                        'عميلة',
                    phone,
                    email: userData.email || null,
                    city: userData.city || null,
                    district: userData.district || userData.area || null,
                }, userId, 'registered');
                profiles.push(profile);
            }
            catch (err) {
                console.warn('⚠️ Could not resolve client for booking user:', userId, err);
            }
        }
        profiles.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'));
        return applyClientListFilters(profiles, queryParams);
    },
    /**
     * Get a single client by ID (deterministic ID)
     */
    async getClient(clientId) {
        try {
            const clientRef = (0, firestore_1.doc)(firebase_1.db, 'clients', clientId);
            const clientSnap = await (0, firestore_1.getDoc)(clientRef);
            if (!clientSnap.exists()) {
                return null;
            }
            const data = clientSnap.data();
            return clientDocToProfile(clientSnap.id, data);
        }
        catch (error) {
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
    async upsertClient(stylistId, phone, clientData, userId = null, source = 'manual') {
        try {
            if (!stylistId) {
                throw new Error('stylistId is required');
            }
            if (!phone) {
                throw new Error('phone is required');
            }
            const phoneE164 = (0, phone_utils_1.normalizeToE164)(phone);
            const clientId = (0, phone_utils_1.getClientId)(stylistId, phone);
            const clientRef = (0, firestore_1.doc)(firebase_1.db, 'clients', clientId);
            console.log('🔄 Upserting client:', {
                clientId,
                stylistId,
                phoneE164,
                phone,
                userId,
                source,
            });
            // Check if client already exists
            const existing = await (0, firestore_1.getDoc)(clientRef);
            const existingData = existing.exists() ? existing.data() : null;
            // Determine nameSnapshot
            let nameSnapshot = clientData.name || '';
            // If registered user and we have userId, try to get name from users collection
            if (userId && source === 'registered') {
                try {
                    const userRef = (0, firestore_1.doc)(firebase_1.db, 'users', userId);
                    const userSnap = await (0, firestore_1.getDoc)(userRef);
                    if (userSnap.exists()) {
                        const userData = userSnap.data();
                        nameSnapshot = userData.name || userData.displayName || nameSnapshot || '';
                    }
                }
                catch (error) {
                    console.warn('Could not fetch user name from users collection:', error);
                }
            }
            // If client exists, merge data; otherwise create new
            const docData = {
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
                    createdAt: firestore_1.Timestamp.fromDate(new Date(note.createdAt)),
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
                updatedAt: (0, firestore_1.serverTimestamp)(),
            };
            // Set createdAt only if new client
            if (!existing.exists()) {
                docData.createdAt = (0, firestore_1.serverTimestamp)();
            }
            await (0, firestore_1.setDoc)(clientRef, docData, { merge: true });
            console.log('✅ Client upserted to Firestore:', {
                clientId,
                stylistId,
                phoneE164,
                nameSnapshot: docData.nameSnapshot,
                userId: docData.userId,
                source: docData.source,
            });
            // Return the upserted client
            const updated = await (0, firestore_1.getDoc)(clientRef);
            const data = updated.data();
            const profile = clientDocToProfile(updated.id, data);
            console.log('📋 Returning client profile:', {
                id: profile.id,
                name: profile.name,
                phone: profile.phone,
            });
            return profile;
        }
        catch (error) {
            console.error('Error upserting client:', error);
            throw error;
        }
    },
    /**
     * Update an existing client
     */
    async updateClient(clientId, updates) {
        try {
            const clientRef = (0, firestore_1.doc)(firebase_1.db, 'clients', clientId);
            const updateData = {
                updatedAt: (0, firestore_1.serverTimestamp)(),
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
                    createdAt: firestore_1.Timestamp.fromDate(new Date(note.createdAt)),
                }));
            }
            await (0, firestore_1.updateDoc)(clientRef, updateData);
        }
        catch (error) {
            console.error('Error updating client:', error);
            throw error;
        }
    },
    /**
     * Add a visit to client's history and update stats
     */
    async addVisit(clientId, visit) {
        try {
            const clientRef = (0, firestore_1.doc)(firebase_1.db, 'clients', clientId);
            const clientSnap = await (0, firestore_1.getDoc)(clientRef);
            if (!clientSnap.exists()) {
                throw new Error('العميل غير موجود');
            }
            const data = clientSnap.data();
            const visitHistory = data.visitHistory || [];
            // Add new visit
            visitHistory.push({
                id: visit.id,
                service: visit.service,
                staff: visit.staff,
                date: firestore_1.Timestamp.fromDate(new Date(visit.date)),
                total: visit.total,
            });
            // Update stats
            const totalVisits = visitHistory.length;
            const totalMoneySpent = visitHistory.reduce((sum, v) => sum + v.total, 0);
            const averageTicket = totalVisits > 0 ? totalMoneySpent / totalVisits : null;
            const lastVisit = visitHistory[visitHistory.length - 1];
            await (0, firestore_1.updateDoc)(clientRef, {
                visitHistory,
                lastVisit,
                totalVisits,
                totalMoneySpent,
                averageTicket,
                updatedAt: (0, firestore_1.serverTimestamp)(),
            });
        }
        catch (error) {
            console.error('Error adding visit:', error);
            throw error;
        }
    },
    /**
     * Update upcoming appointment
     */
    async updateUpcomingAppointment(clientId, appointment) {
        try {
            const clientRef = (0, firestore_1.doc)(firebase_1.db, 'clients', clientId);
            await (0, firestore_1.updateDoc)(clientRef, {
                upcomingAppointment: appointment ? {
                    id: appointment.id,
                    service: appointment.service,
                    staff: appointment.staff,
                    scheduledFor: firestore_1.Timestamp.fromDate(new Date(appointment.scheduledFor)),
                    status: appointment.status,
                } : null,
                updatedAt: (0, firestore_1.serverTimestamp)(),
            });
        }
        catch (error) {
            console.error('Error updating upcoming appointment:', error);
            throw error;
        }
    },
};
