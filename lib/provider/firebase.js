"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.providerFirebaseService = void 0;
const firestore_1 = require("firebase/firestore");
const firebase_1 = require("../firebase");
const completion_1 = require("./completion");
const PROVIDERS_COLLECTION = 'providers';
const USERS_COLLECTION = 'users';
/**
 * Firebase service for ProviderProfile operations
 */
exports.providerFirebaseService = {
    /**
     * Get provider profile by ID
     */
    async getProfile(providerId) {
        try {
            const providerRef = (0, firestore_1.doc)(firebase_1.db, PROVIDERS_COLLECTION, providerId);
            const providerSnap = await (0, firestore_1.getDoc)(providerRef);
            if (!providerSnap.exists()) {
                return null;
            }
            const data = providerSnap.data();
            return this.convertFirestoreToProvider(data, providerId);
        }
        catch (error) {
            console.error('Error getting provider profile:', error);
            throw error;
        }
    },
    /**
     * Get provider profile by user ID
     */
    async getProfileByUserId(userId) {
        try {
            const providersRef = (0, firestore_1.collection)(firebase_1.db, PROVIDERS_COLLECTION);
            const q = (0, firestore_1.query)(providersRef, (0, firestore_1.where)('userId', '==', userId));
            const querySnapshot = await (0, firestore_1.getDocs)(q);
            if (querySnapshot.empty) {
                return null;
            }
            const doc = querySnapshot.docs[0];
            return this.convertFirestoreToProvider(doc.data(), doc.id);
        }
        catch (error) {
            console.error('Error getting provider profile by user ID:', error);
            throw error;
        }
    },
    /**
     * Get provider profile by employee ID (for linking with User.employeeId)
     */
    async getProfileByEmployeeId(employeeId) {
        try {
            const providerRef = (0, firestore_1.doc)(firebase_1.db, PROVIDERS_COLLECTION, employeeId);
            const providerSnap = await (0, firestore_1.getDoc)(providerRef);
            if (!providerSnap.exists()) {
                return null;
            }
            const data = providerSnap.data();
            return this.convertFirestoreToProvider(data, employeeId);
        }
        catch (error) {
            console.error('Error getting provider profile by employee ID:', error);
            throw error;
        }
    },
    /**
     * Create or update provider profile
     */
    async saveProfile(profile, userId) {
        try {
            const profileData = this.convertProviderToFirestore(profile);
            // Add userId if provided
            if (userId) {
                profileData.userId = userId;
            }
            // Calculate completion percentage
            const completionPercentage = (0, completion_1.calculateCompletion)(profile);
            profileData.completionPercentage = completionPercentage;
            // Update timestamps
            profileData.updatedAt = (0, firestore_1.serverTimestamp)();
            if (!profile.createdAt) {
                profileData.createdAt = (0, firestore_1.serverTimestamp)();
            }
            const providerRef = (0, firestore_1.doc)(firebase_1.db, PROVIDERS_COLLECTION, profile.id);
            await (0, firestore_1.setDoc)(providerRef, profileData, { merge: true });
            // Return updated profile
            const updatedProfile = {
                ...profile,
                completionPercentage,
                updatedAt: new Date().toISOString(),
                createdAt: profile.createdAt || new Date().toISOString(),
            };
            return updatedProfile;
        }
        catch (error) {
            console.error('Error saving provider profile:', error);
            throw error;
        }
    },
    /**
     * Update provider profile (partial update)
     */
    async updateProfile(providerId, updates) {
        try {
            const providerRef = (0, firestore_1.doc)(firebase_1.db, PROVIDERS_COLLECTION, providerId);
            const currentSnap = await (0, firestore_1.getDoc)(providerRef);
            if (!currentSnap.exists()) {
                throw new Error('Provider profile not found');
            }
            const currentData = currentSnap.data();
            const updatedProfile = {
                ...this.convertFirestoreToProvider(currentData, providerId),
                ...updates,
            };
            // Calculate new completion percentage
            const completionPercentage = (0, completion_1.calculateCompletion)(updatedProfile);
            // Convert to Firestore format
            const updateData = this.convertProviderToFirestore(updatedProfile);
            updateData.completionPercentage = completionPercentage;
            updateData.updatedAt = (0, firestore_1.serverTimestamp)();
            await (0, firestore_1.updateDoc)(providerRef, updateData);
            return {
                ...updatedProfile,
                completionPercentage,
                updatedAt: new Date().toISOString(),
            };
        }
        catch (error) {
            console.error('Error updating provider profile:', error);
            throw error;
        }
    },
    /**
     * Get all providers (for admin or public listing)
     */
    async getAllProviders() {
        try {
            const providersRef = (0, firestore_1.collection)(firebase_1.db, PROVIDERS_COLLECTION);
            const querySnapshot = await (0, firestore_1.getDocs)(providersRef);
            return querySnapshot.docs.map(doc => this.convertFirestoreToProvider(doc.data(), doc.id));
        }
        catch (error) {
            console.error('Error getting all providers:', error);
            throw error;
        }
    },
    /**
     * Convert Firestore document to ProviderProfile
     */
    convertFirestoreToProvider(data, id) {
        return {
            id,
            name: data.name || '',
            phone: data.phone || '',
            email: data.email || null,
            city: data.city || null,
            district: data.district || null,
            address: data.address || null,
            bio: data.bio || null,
            profileImage: data.profileImage || null,
            services: data.services || [],
            servicesWithDuration: data.servicesWithDuration || [],
            specialties: data.specialties || [],
            experienceYears: data.experienceYears ?? null,
            certifications: data.certifications || [],
            portfolioImages: data.portfolioImages || [],
            workingHours: data.workingHours || {},
            priceRange: data.priceRange || { min: null, max: null },
            socialMedia: data.socialMedia || {
                instagram: null,
                tiktok: null,
                snapchat: null,
            },
            bankAccount: data.bankAccount || null,
            completionPercentage: data.completionPercentage || 0,
            createdAt: this.convertTimestamp(data.createdAt),
            updatedAt: this.convertTimestamp(data.updatedAt),
        };
    },
    /**
     * Convert ProviderProfile to Firestore format
     */
    convertProviderToFirestore(profile) {
        return {
            name: profile.name,
            phone: profile.phone,
            email: profile.email || null,
            city: profile.city || null,
            district: profile.district || null,
            address: profile.address || null,
            bio: profile.bio || null,
            profileImage: profile.profileImage || null,
            services: profile.services || [],
            servicesWithDuration: profile.servicesWithDuration || [],
            specialties: profile.specialties || [],
            experienceYears: profile.experienceYears ?? null,
            certifications: profile.certifications || [],
            portfolioImages: profile.portfolioImages || [],
            workingHours: profile.workingHours || {},
            priceRange: profile.priceRange || { min: null, max: null },
            socialMedia: profile.socialMedia || {
                instagram: null,
                tiktok: null,
                snapchat: null,
            },
            bankAccount: profile.bankAccount || null,
            completionPercentage: profile.completionPercentage || 0,
        };
    },
    /**
     * Convert Firestore Timestamp to ISO string
     */
    convertTimestamp(timestamp) {
        if (!timestamp) {
            return new Date().toISOString();
        }
        if (timestamp instanceof firestore_1.Timestamp) {
            return timestamp.toDate().toISOString();
        }
        if (timestamp.toDate && typeof timestamp.toDate === 'function') {
            return timestamp.toDate().toISOString();
        }
        if (typeof timestamp === 'string') {
            return timestamp;
        }
        return new Date().toISOString();
    },
};
