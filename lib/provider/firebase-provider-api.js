"use strict";
/**
 * Provider API using Firestore
 * Loads stylist data from Firestore
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.providerFirebaseApi = void 0;
const auth_1 = require("firebase/auth");
const firestore_1 = require("firebase/firestore");
const firebase_1 = require("../firebase");
const firebase_service_1 = require("../stylist/firebase-service");
const completion_1 = require("./completion");
// Admin auth UID - will be replaced with actual auth when login is implemented
const ADMIN_AUTH_UID = 'bhpMweuj3KQlVIyX8J97TLzZvkn1';
/**
 * Get current user UID (from Firebase Auth)
 */
/** Salon Firestore doc id (employees use users.stylistId; owners often use auth uid). */
async function getStylistDocumentIdForAuthUser(authUid) {
    try {
        const userSnap = await (0, firestore_1.getDoc)((0, firestore_1.doc)(firebase_1.db, 'users', authUid));
        if (userSnap.exists()) {
            const stylistId = userSnap.data()?.stylistId;
            if (typeof stylistId === 'string' && stylistId.trim().length > 0) {
                return stylistId.trim();
            }
        }
    }
    catch (e) {
        console.warn('Could not resolve stylistId from users doc:', e);
    }
    return authUid;
}
async function getCurrentUserId() {
    return new Promise((resolve, reject) => {
        // First, check if user is already available synchronously
        const currentUser = firebase_1.auth.currentUser;
        if (currentUser) {
            resolve(currentUser.uid);
            return;
        }
        // If not, wait for auth state to be established
        // Use a timeout to avoid waiting forever
        const timeout = setTimeout(() => {
            unsubscribe();
            reject(new Error('User not authenticated. Please log in.'));
        }, 5000); // 5 second timeout
        const unsubscribe = (0, auth_1.onAuthStateChanged)(firebase_1.auth, (user) => {
            clearTimeout(timeout);
            unsubscribe();
            if (user) {
                resolve(user.uid);
            }
            else {
                // User must be logged in
                reject(new Error('User not authenticated. Please log in.'));
            }
        });
    });
}
/**
 * Provider API that uses Firestore
 */
exports.providerFirebaseApi = {
    /**
     * Get current user's stylist profile from Firestore
     */
    async getProfile() {
        try {
            const authUid = await getCurrentUserId();
            const stylistDocId = await getStylistDocumentIdForAuthUser(authUid);
            console.log('Loading stylist profile:', { authUid, stylistDocId });
            let profile = await firebase_service_1.stylistFirebaseService.getStylist(stylistDocId);
            if (!profile && stylistDocId !== authUid) {
                profile = await firebase_service_1.stylistFirebaseService.getStylistByUserId(authUid);
            }
            if (!profile) {
                throw new Error('Stylist profile not found in Firestore. Please create the document first.');
            }
            // Recalculate completion
            profile.completionPercentage = (0, completion_1.calculateCompletion)(profile);
            console.log('Profile loaded successfully:', profile.name);
            return profile;
        }
        catch (error) {
            console.error('Error loading profile from Firestore:', error);
            throw error;
        }
    },
    /**
     * Update stylist profile in Firestore
     */
    async updateProfile(updates) {
        try {
            const authUid = await getCurrentUserId();
            const stylistDocId = await getStylistDocumentIdForAuthUser(authUid);
            console.log('Updating stylist profile:', { authUid, stylistDocId, updateKeys: Object.keys(updates) });
            const updatedProfile = await firebase_service_1.stylistFirebaseService.updateStylist(stylistDocId, updates, authUid);
            console.log('Profile updated successfully');
            return updatedProfile;
        }
        catch (error) {
            console.error('Error updating profile in Firestore:', error);
            throw error;
        }
    },
    /**
     * Get completion percentage
     */
    async getCompletionPercentage() {
        const profile = await this.getProfile();
        return profile.completionPercentage;
    },
};
