"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.stylistFirebaseService = void 0;
const firestore_1 = require("firebase/firestore");
const firebase_1 = require("../firebase");
const completion_1 = require("./completion");
const STYLISTS_COLLECTION = 'stylists';
/**
 * Firebase service for Stylist (Provider) operations using stylists collection
 * Maps ProviderProfile to stylists collection structure
 */
exports.stylistFirebaseService = {
    /**
     * Get stylist profile by document ID
     */
    async getStylist(stylistId) {
        try {
            const stylistRef = (0, firestore_1.doc)(firebase_1.db, STYLISTS_COLLECTION, stylistId);
            const stylistSnap = await (0, firestore_1.getDoc)(stylistRef);
            if (!stylistSnap.exists()) {
                return null;
            }
            const data = stylistSnap.data();
            return this.convertFirestoreToProvider(data, stylistId);
        }
        catch (error) {
            console.error('Error getting stylist profile:', error);
            throw error;
        }
    },
    /**
     * Get stylist profile by Firebase Auth UID (userId field)
     */
    async getStylistByUserId(userId) {
        try {
            // First, we need to find the stylist document that has this userId
            // Since we can't query directly, we'll need to store a mapping
            // For now, we'll use a convention: stylist document ID = userId or store userId in document
            const stylistRef = (0, firestore_1.doc)(firebase_1.db, STYLISTS_COLLECTION, userId);
            const stylistSnap = await (0, firestore_1.getDoc)(stylistRef);
            if (stylistSnap.exists()) {
                const data = stylistSnap.data();
                // Verify it's the same userId
                if (data.userId === userId || data.authUserId === userId) {
                    return this.convertFirestoreToProvider(data, userId);
                }
            }
            return null;
        }
        catch (error) {
            console.error('Error getting stylist profile by user ID:', error);
            throw error;
        }
    },
    /**
     * Create new stylist document (does NOT overwrite existing)
     */
    async createStylist(stylistId, profile, userId) {
        try {
            // Check if document already exists
            const stylistRef = (0, firestore_1.doc)(firebase_1.db, STYLISTS_COLLECTION, stylistId);
            const existingSnap = await (0, firestore_1.getDoc)(stylistRef);
            if (existingSnap.exists()) {
                throw new Error(`Stylist document with ID ${stylistId} already exists. Cannot overwrite.`);
            }
            const profileData = this.convertProviderToFirestore(profile);
            // Add userId for authentication mapping
            profileData.userId = userId;
            profileData.authUserId = userId; // Also store as authUserId for clarity
            // Calculate completion percentage
            const completionPercentage = (0, completion_1.calculateCompletion)(profile);
            profileData.completionPercentage = completionPercentage;
            // Set timestamps
            profileData.createdAt = (0, firestore_1.serverTimestamp)();
            profileData.updatedAt = (0, firestore_1.serverTimestamp)();
            // Create the document
            await (0, firestore_1.setDoc)(stylistRef, profileData);
            // Return updated profile
            return {
                ...profile,
                id: stylistId,
                completionPercentage,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
            };
        }
        catch (error) {
            console.error('Error creating stylist profile:', error);
            throw error;
        }
    },
    /**
     * Update stylist profile (only updates, does not create)
     */
    async updateStylist(stylistId, updates) {
        try {
            const stylistRef = (0, firestore_1.doc)(firebase_1.db, STYLISTS_COLLECTION, stylistId);
            const currentSnap = await (0, firestore_1.getDoc)(stylistRef);
            if (!currentSnap.exists()) {
                throw new Error('Stylist profile not found');
            }
            const currentData = currentSnap.data();
            const currentProfile = this.convertFirestoreToProvider(currentData, stylistId);
            const updatedProfile = {
                ...currentProfile,
                ...updates,
            };
            // Calculate new completion percentage
            const completionPercentage = (0, completion_1.calculateCompletion)(updatedProfile);
            // Convert to Firestore format
            const updateData = {};
            // Only update fields that are provided
            if (updates.name !== undefined)
                updateData.name = updates.name;
            if (updates.phone !== undefined)
                updateData.phone = updates.phone;
            if (updates.email !== undefined)
                updateData.email = updates.email || null;
            if (updates.city !== undefined)
                updateData.city = updates.city || null;
            if (updates.district !== undefined)
                updateData.district = updates.district || null;
            if (updates.address !== undefined)
                updateData.address = updates.address || null;
            if (updates.bio !== undefined)
                updateData.bio = updates.bio || null;
            if (updates.profileImage !== undefined)
                updateData.profileImage = updates.profileImage || null;
            if (updates.services !== undefined)
                updateData.services = updates.services;
            if (updates.servicesWithDuration !== undefined)
                updateData.servicesWithDuration = updates.servicesWithDuration;
            if (updates.specialties !== undefined)
                updateData.specialties = updates.specialties;
            if (updates.experienceYears !== undefined)
                updateData.experienceYears = updates.experienceYears ?? null;
            if (updates.certifications !== undefined)
                updateData.certifications = updates.certifications;
            if (updates.portfolioImages !== undefined)
                updateData.portfolioImages = updates.portfolioImages;
            if (updates.workingHours !== undefined)
                updateData.workingHours = updates.workingHours;
            if (updates.priceRange !== undefined)
                updateData.priceRange = updates.priceRange || { min: null, max: null };
            if (updates.socialMedia !== undefined)
                updateData.socialMedia = updates.socialMedia;
            if (updates.bankAccount !== undefined)
                updateData.bankAccount = updates.bankAccount || null;
            updateData.completionPercentage = completionPercentage;
            updateData.updatedAt = (0, firestore_1.serverTimestamp)();
            await (0, firestore_1.updateDoc)(stylistRef, updateData);
            return {
                ...updatedProfile,
                completionPercentage,
                updatedAt: new Date().toISOString(),
            };
        }
        catch (error) {
            console.error('Error updating stylist profile:', error);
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
            profileImage: data.profileImage || data.image || null, // Map image to profileImage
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
            id: profile.id,
            name: profile.name,
            phone: profile.phone,
            email: profile.email || null,
            city: profile.city || null,
            district: profile.district || null,
            address: profile.address || null,
            bio: profile.bio || null,
            profileImage: profile.profileImage || null,
            image: profile.profileImage || null, // Also store as image for compatibility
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
