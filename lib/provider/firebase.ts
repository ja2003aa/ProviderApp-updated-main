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
  Timestamp
} from 'firebase/firestore';
import { db } from '../firebase';
import type { ProviderProfile } from './types';
import { calculateCompletion } from './completion';

const PROVIDERS_COLLECTION = 'providers';
const USERS_COLLECTION = 'users';

/**
 * Firebase service for ProviderProfile operations
 */
export const providerFirebaseService = {
  /**
   * Get provider profile by ID
   */
  async getProfile(providerId: string): Promise<ProviderProfile | null> {
    try {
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
   * Get provider profile by user ID
   */
  async getProfileByUserId(userId: string): Promise<ProviderProfile | null> {
    try {
      const providersRef = collection(db, PROVIDERS_COLLECTION);
      const q = query(providersRef, where('userId', '==', userId));
      const querySnapshot = await getDocs(q);
      
      if (querySnapshot.empty) {
        return null;
      }
      
      const doc = querySnapshot.docs[0];
      return this.convertFirestoreToProvider(doc.data(), doc.id);
    } catch (error) {
      console.error('Error getting provider profile by user ID:', error);
      throw error;
    }
  },

  /**
   * Get provider profile by employee ID (for linking with User.employeeId)
   */
  async getProfileByEmployeeId(employeeId: string): Promise<ProviderProfile | null> {
    try {
      const providerRef = doc(db, PROVIDERS_COLLECTION, employeeId);
      const providerSnap = await getDoc(providerRef);
      
      if (!providerSnap.exists()) {
        return null;
      }
      
      const data = providerSnap.data();
      return this.convertFirestoreToProvider(data, employeeId);
    } catch (error) {
      console.error('Error getting provider profile by employee ID:', error);
      throw error;
    }
  },

  /**
   * Create or update provider profile
   */
  async saveProfile(profile: ProviderProfile, userId?: string): Promise<ProviderProfile> {
    try {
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
      if (!profile.createdAt) {
        profileData.createdAt = serverTimestamp();
      }
      
      const providerRef = doc(db, PROVIDERS_COLLECTION, profile.id);
      await setDoc(providerRef, profileData, { merge: true });
      
      // Return updated profile
      const updatedProfile: ProviderProfile = {
        ...profile,
        completionPercentage,
        updatedAt: new Date().toISOString(),
        createdAt: profile.createdAt || new Date().toISOString(),
      };
      
      return updatedProfile;
    } catch (error) {
      console.error('Error saving provider profile:', error);
      throw error;
    }
  },

  /**
   * Update provider profile (partial update)
   */
  async updateProfile(
    providerId: string, 
    updates: Partial<ProviderProfile>
  ): Promise<ProviderProfile> {
    try {
      const providerRef = doc(db, PROVIDERS_COLLECTION, providerId);
      const currentSnap = await getDoc(providerRef);
      
      if (!currentSnap.exists()) {
        throw new Error('Provider profile not found');
      }
      
      const currentData = currentSnap.data();
      const updatedProfile: ProviderProfile = {
        ...this.convertFirestoreToProvider(currentData, providerId),
        ...updates,
      };
      
      // Calculate new completion percentage
      const completionPercentage = calculateCompletion(updatedProfile);
      
      // Convert to Firestore format
      const updateData = this.convertProviderToFirestore(updatedProfile);
      updateData.completionPercentage = completionPercentage;
      updateData.updatedAt = serverTimestamp();
      
      await updateDoc(providerRef, updateData);
      
      return {
        ...updatedProfile,
        completionPercentage,
        updatedAt: new Date().toISOString(),
      };
    } catch (error) {
      console.error('Error updating provider profile:', error);
      throw error;
    }
  },

  /**
   * Get all providers (for admin or public listing)
   */
  async getAllProviders(): Promise<ProviderProfile[]> {
    try {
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


