/**
 * Provider API using Firestore
 * Loads stylist data from Firestore
 */

import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../firebase';
import { stylistFirebaseService } from '../stylist/firebase-service';
import type { ProviderProfile } from './types';
import { calculateCompletion } from './completion';

// Admin auth UID - will be replaced with actual auth when login is implemented
const ADMIN_AUTH_UID = 'bhpMweuj3KQlVIyX8J97TLzZvkn1';

  /**
   * Get current user UID (from Firebase Auth)
   */
async function getCurrentUserId(): Promise<string> {
  return new Promise((resolve, reject) => {
    // First, check if user is already available synchronously
    const currentUser = auth.currentUser;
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

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      clearTimeout(timeout);
      unsubscribe();
      if (user) {
        resolve(user.uid);
      } else {
        // User must be logged in
        reject(new Error('User not authenticated. Please log in.'));
      }
    });
  });
}

/**
 * Provider API that uses Firestore
 */
export const providerFirebaseApi = {
  /**
   * Get current user's stylist profile from Firestore
   */
  async getProfile(): Promise<ProviderProfile> {
    try {
      const userId = await getCurrentUserId();
      console.log('Loading stylist profile for user:', userId);
      
      // Get stylist profile using user's UID
      const profile = await stylistFirebaseService.getStylistByUserId(userId);
      
      if (!profile) {
        throw new Error('Stylist profile not found in Firestore. Please create the document first.');
      }

      // Recalculate completion
      profile.completionPercentage = calculateCompletion(profile);
      console.log('Profile loaded successfully:', profile.name);
      return profile;
    } catch (error) {
      console.error('Error loading profile from Firestore:', error);
      throw error;
    }
  },

  /**
   * Update stylist profile in Firestore
   */
  async updateProfile(updates: Partial<ProviderProfile>): Promise<ProviderProfile> {
    try {
      const userId = await getCurrentUserId();
      console.log('Updating stylist profile for user:', userId, 'Updates:', updates);
      
      // Update stylist profile using user's UID as document ID
      const updatedProfile = await stylistFirebaseService.updateStylist(
        userId,
        updates,
        userId
      );
      
      console.log('Profile updated successfully');
      return updatedProfile;
    } catch (error) {
      console.error('Error updating profile in Firestore:', error);
      throw error;
    }
  },

  /**
   * Get completion percentage
   */
  async getCompletionPercentage(): Promise<number> {
    const profile = await this.getProfile();
    return profile.completionPercentage;
  },
};

