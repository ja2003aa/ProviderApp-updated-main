"use strict";
/**
 * Provider Firebase Service using Admin SDK (Node.js)
 *
 * This service uses Firebase Admin SDK to add new data to existing collections
 * without modifying existing data
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.providerFirebaseAdminNodeService = void 0;
const firebase_admin_node_1 = require("../firebase-admin-node");
const completion_1 = require("./completion");
const admin = __importStar(require("firebase-admin"));
const PROVIDERS_COLLECTION = 'providers';
const USERS_COLLECTION = 'users';
/**
 * Admin Firebase service for ProviderProfile operations (Node.js/Backend)
 * Uses Admin SDK to add new data only (no modifications to existing data)
 */
exports.providerFirebaseAdminNodeService = {
    /**
     * Get Firestore instance (admin)
     */
    getDb() {
        return (0, firebase_admin_node_1.getAdminFirestore)();
    },
    /**
     * Get provider profile by ID (read-only, safe)
     */
    async getProfile(providerId) {
        try {
            const db = this.getDb();
            const providerRef = db.collection(PROVIDERS_COLLECTION).doc(providerId);
            const providerSnap = await providerRef.get();
            if (!providerSnap.exists) {
                return null;
            }
            const data = providerSnap.data();
            if (!data) {
                return null;
            }
            return this.convertFirestoreToProvider(data, providerId);
        }
        catch (error) {
            console.error('Error getting provider profile:', error);
            throw error;
        }
    },
    /**
     * Add new provider profile (only adds, doesn't modify existing)
     */
    async addProfile(profile, userId) {
        try {
            const db = this.getDb();
            const profileRef = db.collection(PROVIDERS_COLLECTION).doc(profile.id);
            // Check if profile already exists
            const existingSnap = await profileRef.get();
            if (existingSnap.exists) {
                console.warn(`⚠️  Profile ${profile.id} already exists. Skipping to avoid overwriting.`);
                // Return existing profile instead of overwriting
                const existingData = existingSnap.data();
                if (existingData) {
                    return this.convertFirestoreToProvider(existingData, profile.id);
                }
            }
            // Prepare data
            const profileData = this.convertProviderToFirestore(profile);
            // Add userId if provided
            if (userId) {
                profileData.userId = userId;
            }
            // Calculate completion percentage
            const completionPercentage = (0, completion_1.calculateCompletion)(profile);
            profileData.completionPercentage = completionPercentage;
            // Add timestamps
            profileData.createdAt = admin.firestore.FieldValue.serverTimestamp();
            profileData.updatedAt = admin.firestore.FieldValue.serverTimestamp();
            // Add new profile
            await profileRef.set(profileData);
            console.log(`✅ Successfully added new provider profile: ${profile.id}`);
            // Return created profile
            const createdProfile = {
                ...profile,
                completionPercentage,
                updatedAt: new Date().toISOString(),
                createdAt: profile.createdAt || new Date().toISOString(),
            };
            return createdProfile;
        }
        catch (error) {
            console.error('❌ Error adding provider profile:', error);
            throw error;
        }
    },
    /**
     * Add multiple provider profiles in batch (safe - only adds new)
     */
    async addProfilesBatch(profiles) {
        try {
            const db = this.getDb();
            const batch = db.batch();
            const added = [];
            const skipped = [];
            const errors = [];
            // Check existing profiles first
            for (const profile of profiles) {
                try {
                    const profileRef = db.collection(PROVIDERS_COLLECTION).doc(profile.id);
                    const existingSnap = await profileRef.get();
                    if (existingSnap.exists) {
                        skipped.push(profile.id);
                        continue;
                    }
                    // Prepare data
                    const profileData = this.convertProviderToFirestore(profile);
                    const completionPercentage = (0, completion_1.calculateCompletion)(profile);
                    profileData.completionPercentage = completionPercentage;
                    profileData.createdAt = admin.firestore.FieldValue.serverTimestamp();
                    profileData.updatedAt = admin.firestore.FieldValue.serverTimestamp();
                    // Add to batch
                    batch.set(profileRef, profileData);
                    added.push(profile.id);
                }
                catch (error) {
                    errors.push({
                        id: profile.id,
                        error: error.message || 'Unknown error'
                    });
                }
            }
            // Commit batch
            if (added.length > 0) {
                await batch.commit();
                console.log(`✅ Successfully added ${added.length} profiles`);
                if (skipped.length > 0) {
                    console.log(`⚠️  Skipped ${skipped.length} existing profiles`);
                }
            }
            return { added, skipped, errors };
        }
        catch (error) {
            console.error('❌ Error adding profiles batch:', error);
            throw error;
        }
    },
    /**
     * Get all providers (read-only)
     */
    async getAllProviders() {
        try {
            const db = this.getDb();
            const providersRef = db.collection(PROVIDERS_COLLECTION);
            const snapshot = await providersRef.get();
            return snapshot.docs.map(doc => this.convertFirestoreToProvider(doc.data(), doc.id));
        }
        catch (error) {
            console.error('Error getting all providers:', error);
            throw error;
        }
    },
    /**
     * Add new field to existing collection (safe - only adds, doesn't modify)
     */
    async addFieldToCollection(collectionName, documentId, fieldName, fieldValue) {
        try {
            const db = this.getDb();
            const docRef = db.collection(collectionName).doc(documentId);
            const docSnap = await docRef.get();
            if (!docSnap.exists) {
                throw new Error(`Document ${documentId} does not exist in ${collectionName}`);
            }
            const data = docSnap.data();
            if (!data) {
                throw new Error(`Document ${documentId} has no data`);
            }
            // Check if field already exists
            if (data[fieldName] !== undefined) {
                console.warn(`⚠️  Field ${fieldName} already exists in ${collectionName}/${documentId}. Skipping.`);
                return;
            }
            // Add new field
            await docRef.update({
                [fieldName]: fieldValue,
                updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            });
            console.log(`✅ Successfully added field ${fieldName} to ${collectionName}/${documentId}`);
        }
        catch (error) {
            console.error(`❌ Error adding field ${fieldName}:`, error);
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
        if (timestamp instanceof admin.firestore.Timestamp) {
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
