/**
 * Provider Firebase Service with Admin Access
 * 
 * This service uses admin credentials to add new data to existing collections
 * without modifying existing data
 */

import { 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  collection, 
  query, 
  where, 
  getDocs,
  serverTimestamp,
  Timestamp,
  writeBatch
} from 'firebase/firestore';
import { firebaseAdminService } from '../firebase-admin';
import type { ProviderProfile } from './types';
import { calculateCompletion } from './completion';

const PROVIDERS_COLLECTION = 'providers';
const USERS_COLLECTION = 'users';

/**
 * Admin Firebase service for ProviderProfile operations
 * Uses admin credentials to add new data only (no modifications to existing data)
 */
export const providerFirebaseAdminService = {
  /**
   * Get Firestore instance (with admin access)
   */
  getDb() {
    return firebaseAdminService.getFirestore();
  },

  /**
   * Check if admin is authenticated
   */
  isAuthenticated(): boolean {
    return firebaseAdminService.isAdminAuthenticated();
  },

  /**
   * Get provider profile by ID (read-only, safe)
   */
  async getProfile(providerId: string): Promise<ProviderProfile | null> {
    try {
      if (!this.isAuthenticated()) {
        throw new Error('Admin not authenticated');
      }

      const db = this.getDb();
      const providerRef = doc(db, PROVIDERS_COLLECTION, providerId);
      const providerSnap = await getDoc(providerRef);
      
      if (!providerSnap.exists()) {
        return null;
      }
      
      const data = providerSnap.data();
      return this.convertFirestoreToProvider(data, providerId);
    } catch (error) {
      console.error('Error getting provider profile:', error);
      throw error;
    }
  },

  /**
   * Add new provider profile (only adds, doesn't modify existing)
   */
  async addProfile(profile: ProviderProfile, userId?: string): Promise<ProviderProfile> {
    try {
      if (!this.isAuthenticated()) {
        throw new Error('Admin not authenticated');
      }

      const db = this.getDb();
      
      // Check if profile already exists
      const existingRef = doc(db, PROVIDERS_COLLECTION, profile.id);
      const existingSnap = await getDoc(existingRef);
      
      if (existingSnap.exists()) {
        console.warn(`Profile ${profile.id} already exists. Skipping to avoid overwriting.`);
        // Return existing profile instead of overwriting
        return this.convertFirestoreToProvider(existingSnap.data(), profile.id);
      }

      // Prepare data
      const profileData = this.convertProviderToFirestore(profile);
      
      // Add userId if provided
      if (userId) {
        profileData.userId = userId;
      }
      
      // Calculate completion percentage
      const completionPercentage = calculateCompletion(profile);
      profileData.completionPercentage = completionPercentage;
      
      // Update timestamps
      profileData.updatedAt = serverTimestamp();
      profileData.createdAt = serverTimestamp();
      
      // Add new profile (using setDoc with merge: false to ensure it's new)
      await setDoc(existingRef, profileData);
      
      console.log(`Successfully added new provider profile: ${profile.id}`);
      
      // Return created profile
      const createdProfile: ProviderProfile = {
        ...profile,
        completionPercentage,
        updatedAt: new Date().toISOString(),
        createdAt: profile.createdAt || new Date().toISOString(),
      };
      
      return createdProfile;
    } catch (error) {
      console.error('Error adding provider profile:', error);
      throw error;
    }
  },

  /**
   * Add multiple provider profiles in batch (safe - only adds new)
   */
  async addProfilesBatch(profiles: ProviderProfile[]): Promise<{
    added: string[];
    skipped: string[];
    errors: Array<{ id: string; error: string }>;
  }> {
    try {
      if (!this.isAuthenticated()) {
        throw new Error('Admin not authenticated');
      }

      const db = this.getDb();
      const batch = writeBatch(db);
      
      const added: string[] = [];
      const skipped: string[] = [];
      const errors: Array<{ id: string; error: string }> = [];

      // Check existing profiles first
      for (const profile of profiles) {
        try {
          const profileRef = doc(db, PROVIDERS_COLLECTION, profile.id);
          const existingSnap = await getDoc(profileRef);
          
          if (existingSnap.exists()) {
            skipped.push(profile.id);
            continue;
          }

          // Prepare data
          const profileData = this.convertProviderToFirestore(profile);
          const completionPercentage = calculateCompletion(profile);
          profileData.completionPercentage = completionPercentage;
          profileData.createdAt = serverTimestamp();
          profileData.updatedAt = serverTimestamp();

          // Add to batch
          batch.set(profileRef, profileData);
          added.push(profile.id);
        } catch (error: any) {
          errors.push({
            id: profile.id,
            error: error.message || 'Unknown error'
          });
        }
      }

      // Commit batch
      if (added.length > 0) {
        await batch.commit();
        console.log(`Successfully added ${added.length} profiles`);
      }

      return { added, skipped, errors };
    } catch (error) {
      console.error('Error adding profiles batch:', error);
      throw error;
    }
  },

  /**
   * Get all providers (read-only)
   */
  async getAllProviders(): Promise<ProviderProfile[]> {
    try {
      if (!this.isAuthenticated()) {
        throw new Error('Admin not authenticated');
      }

      const db = this.getDb();
      const providersRef = collection(db, PROVIDERS_COLLECTION);
      const querySnapshot = await getDocs(providersRef);
      
      return querySnapshot.docs.map(doc => 
        this.convertFirestoreToProvider(doc.data(), doc.id)
      );
    } catch (error) {
      console.error('Error getting all providers:', error);
      throw error;
    }
  },

  /**
   * Convert Firestore document to ProviderProfile
   */
  convertFirestoreToProvider(data: any, id: string): ProviderProfile {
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
  convertProviderToFirestore(profile: ProviderProfile): any {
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
  convertTimestamp(timestamp: any): string {
    if (!timestamp) {
      return new Date().toISOString();
    }
    
    if (timestamp instanceof Timestamp) {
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


