import { 
  deleteField,
  doc, 
  getDoc, 
  updateDoc, 
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';
import { db } from '../firebase';
import type { ProviderProfile } from '../provider/types';
import type { StylistDocument, StylistTeamMember } from './types';
import { stylistToProviderProfile, providerWorkingHoursToStylistWorkingHours } from './mapper';
import { calculateCompletion } from '../provider/completion';
import {
  attachStudioPrivateLocationToProfile,
  saveStudioPrivateLocation,
} from './studio-private-location-firestore';

const STYLISTS_COLLECTION = 'stylists';

function pickSocialValue(
  contactKey: 'instagramUrl' | 'tiktokUrl' | 'snapchatUrl',
  socialKey: 'instagram' | 'tiktok' | 'snapchat',
  currentContact: StylistDocument['contact'] | undefined,
  updates: Pick<ProviderProfile, 'socialMedia' | 'contact'>
): string | null {
  if (updates.contact !== undefined) {
    const value = updates.contact[contactKey];
    if (value !== undefined) {
      return value || null;
    }
  }

  if (updates.socialMedia !== undefined) {
    const value = updates.socialMedia[socialKey];
    if (value !== undefined) {
      return value || null;
    }
  }

  return currentContact?.[contactKey] ?? null;
}

function resolveSocialMediaFields(
  currentContact: StylistDocument['contact'] | undefined,
  updates: Pick<ProviderProfile, 'socialMedia' | 'contact'>
): {
  contact: NonNullable<StylistDocument['contact']>;
  socialMedia: NonNullable<StylistDocument['socialMedia']>;
} | null {
  if (updates.socialMedia === undefined && updates.contact === undefined) {
    return null;
  }

  const instagram = pickSocialValue(
    'instagramUrl',
    'instagram',
    currentContact,
    updates
  );
  const tiktok = pickSocialValue('tiktokUrl', 'tiktok', currentContact, updates);
  const snapchat = pickSocialValue(
    'snapchatUrl',
    'snapchat',
    currentContact,
    updates
  );
  const whatsappNumber =
    updates.contact?.whatsappNumber !== undefined
      ? updates.contact.whatsappNumber || null
      : currentContact?.whatsappNumber ?? null;

  return {
    contact: {
      instagramUrl: instagram,
      tiktokUrl: tiktok,
      snapchatUrl: snapchat,
      whatsappNumber,
    },
    socialMedia: {
      instagram,
      tiktok,
      snapchat,
    },
  };
}

/**
 * Firebase service for Stylist operations using stylists collection
 * Works with actual Stylist schema from Firestore
 */
export const stylistFirebaseService = {
  /**
   * Get stylist document by ID and convert to ProviderProfile
   */
  async getStylist(stylistId: string): Promise<ProviderProfile | null> {
    try {
      const stylistRef = doc(db, STYLISTS_COLLECTION, stylistId);
      const stylistSnap = await getDoc(stylistRef);
      
      if (!stylistSnap.exists()) {
        return null;
      }
      
      const stylistData = stylistSnap.data() as StylistDocument;
      const profile = stylistToProviderProfile({ ...stylistData, id: stylistId });
      const withPrivateLocation = await attachStudioPrivateLocationToProfile(
        stylistId,
        profile,
        stylistData.coords ?? null
      );
      
      // Calculate completion percentage
      withPrivateLocation.completionPercentage = calculateCompletion(withPrivateLocation);
      
      return withPrivateLocation;
    } catch (error) {
      console.error('Error getting stylist profile:', error);
      throw error;
    }
  },

  /**
   * Get stylist profile by Firebase Auth UID
   */
  async getStylistByUserId(userId: string): Promise<ProviderProfile | null> {
    try {
      // Use userId as document ID (as per schema note)
      const stylistRef = doc(db, STYLISTS_COLLECTION, userId);
      const stylistSnap = await getDoc(stylistRef);
      
      if (!stylistSnap.exists()) {
        return null;
      }
      
      const stylistData = stylistSnap.data() as StylistDocument;
      
      // Verify it's the correct user
      if (stylistData.userId !== userId && stylistData.authUserId !== userId) {
        console.warn('Stylist document userId does not match requested userId');
      }
      
      const profile = stylistToProviderProfile({ ...stylistData, id: userId });
      const withPrivateLocation = await attachStudioPrivateLocationToProfile(
        userId,
        profile,
        stylistData.coords ?? null
      );
      withPrivateLocation.completionPercentage = calculateCompletion(withPrivateLocation);
      
      return withPrivateLocation;
    } catch (error) {
      console.error('Error getting stylist profile by user ID:', error);
      throw error;
    }
  },

  /**
   * Update stylist document from ProviderProfile
   */
  async updateStylist(
    stylistId: string,
    updates: Partial<ProviderProfile>,
    authUserId?: string
  ): Promise<ProviderProfile> {
    try {
      const stylistRef = doc(db, STYLISTS_COLLECTION, stylistId);
      const currentSnap = await getDoc(stylistRef);
      
      if (!currentSnap.exists()) {
        throw new Error('Stylist profile not found');
      }
      
      // Get current stylist data
      const currentStylistData = currentSnap.data() as StylistDocument;
      const currentProfile = stylistToProviderProfile({ ...currentStylistData, id: stylistId });
      
      // Merge updates
      const updatedProfile: ProviderProfile = {
        ...currentProfile,
        ...updates,
      };
      
      // Calculate completion
      updatedProfile.completionPercentage = calculateCompletion(updatedProfile);
      
      // Convert to Stylist format
      // IMPORTANT: Firestore doesn't accept undefined values - use null or omit the field
      const stylistUpdates: any = {};
      
      // Map ProviderProfile fields to Stylist fields
      // Only include fields that are explicitly provided in updates
      if (updates.name !== undefined) stylistUpdates.name = updates.name;
      if (updates.phone !== undefined) stylistUpdates.phone = updates.phone;
      
      // For optional fields, use null instead of undefined
      if (updates.email !== undefined) {
        stylistUpdates.email = updates.email || null;
      }
      
      if (updates.city !== undefined) {
        stylistUpdates.city = updates.city || '';
      }
      
      // Support both `area` (preferred) and `district` (legacy) mapping to Firestore `area`
      if (updates.area !== undefined) {
        stylistUpdates.area = updates.area || null;
      }
      if (updates.district !== undefined) {
        stylistUpdates.area = updates.district || null;
      }
      
      // Determine the final serviceType (from updates or current)
      const finalServiceType = updates.serviceType !== undefined ? updates.serviceType : currentStylistData.serviceType;
      
      if (updates.serviceType !== undefined) {
        stylistUpdates.serviceType = updates.serviceType || null;
      }
      
      // Handle deliveryFee - map to ratePerKm in Firestore
      // Only save ratePerKm if serviceType is "home" or "both"
      if (updates.deliveryFee !== undefined) {
        if (finalServiceType === "home" || finalServiceType === "both") {
          stylistUpdates.ratePerKm = updates.deliveryFee !== null && updates.deliveryFee !== undefined ? updates.deliveryFee : null;
        } else {
          // If serviceType is "location", remove ratePerKm
          stylistUpdates.ratePerKm = null;
        }
      } else if (updates.serviceType !== undefined) {
        // If serviceType changed but deliveryFee wasn't updated, clear ratePerKm if switching to "location"
        if (updates.serviceType === "location") {
          stylistUpdates.ratePerKm = null;
        }
        // If switching to "home" or "both", keep existing ratePerKm (don't update if not provided)
      }

      if (updates.homeServiceMinClients !== undefined) {
        if (finalServiceType === "home" || finalServiceType === "both") {
          stylistUpdates.homeServiceMinClients =
            updates.homeServiceMinClients !== null && updates.homeServiceMinClients !== undefined
              ? updates.homeServiceMinClients
              : null;
        } else {
          stylistUpdates.homeServiceMinClients = null;
        }
      } else if (updates.serviceType !== undefined && updates.serviceType === "location") {
        stylistUpdates.homeServiceMinClients = null;
      }
      
      if (updates.bio !== undefined) {
        stylistUpdates.bio = updates.bio || null;
      }
      
      // Handle finance fields
      if (updates.prepaymentOnly !== undefined) {
        stylistUpdates.prepaymentOnly = updates.prepaymentOnly !== null ? updates.prepaymentOnly : null;
        if (updates.prepaymentOnly === true) {
          stylistUpdates.depositPercent = null;
          stylistUpdates.depositMode = null;
          stylistUpdates.depositFixedAmount = null;
          stylistUpdates.depositPerServiceAmount = null;
        }
      }

      const finalPrepaymentOnly =
        updates.prepaymentOnly !== undefined ? updates.prepaymentOnly : currentStylistData.prepaymentOnly;

      if (updates.depositMode !== undefined && finalPrepaymentOnly !== true) {
        stylistUpdates.depositMode = updates.depositMode || null;
      }
      if (updates.depositFixedAmount !== undefined && finalPrepaymentOnly !== true) {
        stylistUpdates.depositFixedAmount =
          updates.depositFixedAmount !== null && updates.depositFixedAmount !== undefined
            ? updates.depositFixedAmount
            : null;
      }
      if (updates.depositPerServiceAmount !== undefined && finalPrepaymentOnly !== true) {
        stylistUpdates.depositPerServiceAmount =
          updates.depositPerServiceAmount !== null && updates.depositPerServiceAmount !== undefined
            ? updates.depositPerServiceAmount
            : null;
      }

      if (updates.depositPercent !== undefined) {
        if (finalPrepaymentOnly !== true) {
          stylistUpdates.depositPercent =
            updates.depositPercent !== null && updates.depositPercent !== undefined
              ? updates.depositPercent
              : null;
        } else {
          stylistUpdates.depositPercent = null;
        }
      } else if (updates.prepaymentOnly === true) {
        stylistUpdates.depositPercent = null;
        stylistUpdates.depositMode = null;
        stylistUpdates.depositFixedAmount = null;
        stylistUpdates.depositPerServiceAmount = null;
      }

      /** When saving deposit settings from profile, align fields to selected mode */
      if (
        updates.depositMode !== undefined &&
        finalPrepaymentOnly !== true &&
        updates.depositMode
      ) {
        const mode = updates.depositMode;
        if (mode === "percent") {
          stylistUpdates.depositFixedAmount = null;
          stylistUpdates.depositPerServiceAmount = null;
        } else if (mode === "fixed_order") {
          stylistUpdates.depositPercent = null;
          stylistUpdates.depositPerServiceAmount = null;
        } else if (mode === "per_service") {
          stylistUpdates.depositPercent = null;
          stylistUpdates.depositFixedAmount = null;
        }
      }
      
      // Handle bufferTimeMinutes
      if (updates.bufferTimeMinutes !== undefined) {
        stylistUpdates.bufferTimeMinutes = updates.bufferTimeMinutes !== null && updates.bufferTimeMinutes !== undefined ? updates.bufferTimeMinutes : null;
      }

      if (updates.maxBookingPeriodType !== undefined) {
        stylistUpdates.maxBookingPeriodType = updates.maxBookingPeriodType || null;
      }
      if (updates.maxBookingMonths !== undefined) {
        stylistUpdates.maxBookingMonths =
          updates.maxBookingMonths !== null && updates.maxBookingMonths !== undefined
            ? updates.maxBookingMonths
            : null;
      }
      if (updates.maxBookingDate !== undefined) {
        stylistUpdates.maxBookingDate = updates.maxBookingDate || null;
      }
      if (updates.minBookingNoticeType !== undefined) {
        stylistUpdates.minBookingNoticeType = updates.minBookingNoticeType || null;
      }
      if (updates.minBookingNoticeValue !== undefined) {
        stylistUpdates.minBookingNoticeValue =
          updates.minBookingNoticeValue !== null && updates.minBookingNoticeValue !== undefined
            ? updates.minBookingNoticeValue
            : null;
      }
      
      const privateLocationPatch: { coords?: ProviderProfile['coords']; address?: string | null } = {};
      if (updates.coords !== undefined) {
        privateLocationPatch.coords = updates.coords ?? null;
        stylistUpdates.coords = deleteField();
      }
      if (updates.address !== undefined) {
        privateLocationPatch.address = updates.address ?? null;
      }
      if (privateLocationPatch.coords !== undefined || privateLocationPatch.address !== undefined) {
        const currentPrivate = await attachStudioPrivateLocationToProfile(
          stylistId,
          currentProfile,
          currentStylistData.coords ?? null
        );
        await saveStudioPrivateLocation(stylistId, {
          coords:
            privateLocationPatch.coords !== undefined
              ? privateLocationPatch.coords
              : currentPrivate.coords ?? null,
          address:
            privateLocationPatch.address !== undefined
              ? privateLocationPatch.address
              : currentPrivate.address ?? null,
        });
        stylistUpdates.coords = deleteField();
        updatedProfile.coords =
          privateLocationPatch.coords !== undefined
            ? privateLocationPatch.coords
            : currentPrivate.coords ?? null;
        updatedProfile.address =
          privateLocationPatch.address !== undefined
            ? privateLocationPatch.address
            : currentPrivate.address ?? null;
      }
      
      // Handle image fields separately
      if (updates.logo !== undefined) {
        stylistUpdates.logo = updates.logo || null;
      }
      if (updates.image !== undefined) {
        stylistUpdates.image = updates.image || null;
      }
      if (updates.portfolioImages !== undefined) {
        stylistUpdates.portfolioImages = updates.portfolioImages;
        stylistUpdates.image = updates.portfolioImages[0] || null;
      }
      // Legacy profileImage support - map to both logo and image
      if (updates.profileImage !== undefined) {
        stylistUpdates.image = updates.profileImage || null;
        stylistUpdates.logo = updates.profileImage || null;
      }
      
      if (updates.specialties !== undefined) {
        if (updates.specialties.length > 0) {
          stylistUpdates.category = updates.specialties[0]; // Use first specialty as category
        } else {
          stylistUpdates.category = null;
        }
      }
      
      if (updates.workingHours !== undefined) {
        stylistUpdates.workingHours = providerWorkingHoursToStylistWorkingHours(updates.workingHours);
      }
      
      const socialMediaUpdates = resolveSocialMediaFields(
        currentStylistData.contact,
        updates
      );
      if (socialMediaUpdates) {
        stylistUpdates.contact = socialMediaUpdates.contact;
        stylistUpdates.socialMedia = socialMediaUpdates.socialMedia;
      }

      // Handle other optional fields that might come as undefined
      
      if (updates.experienceYears !== undefined) {
        stylistUpdates.experienceYears = updates.experienceYears || null;
      }
      
      if (updates.certifications !== undefined) {
        stylistUpdates.certifications = updates.certifications || [];
      }
      
      if (updates.priceRange !== undefined) {
        if (updates.priceRange && (updates.priceRange.min !== null || updates.priceRange.max !== null)) {
          stylistUpdates.priceRange = {
            min: updates.priceRange.min || null,
            max: updates.priceRange.max || null,
          };
        } else {
          stylistUpdates.priceRange = { min: null, max: null };
        }
      }
      
      // Handle team members
      if (updates.team !== undefined) {
        stylistUpdates.team = updates.team.map((member) => {
          const m = member as Record<string, unknown>;
          return {
            id: member.id,
            name: member.name,
            role: member.role,
            employeeRole: member.employeeRole || undefined,
            photo: member.photo || undefined,
            scheduleTemplate: member.scheduleTemplate || undefined,
            serviceTags: member.serviceTags || undefined,
            offPeriods:
              member.offPeriods && member.offPeriods.length > 0
                ? member.offPeriods
                : undefined,
            inviteCredentials: member.inviteCredentials || undefined,
            firebaseUid:
              typeof m.firebaseUid === 'string' ? m.firebaseUid : undefined,
          };
        });
      }
      
      // Handle isFreelancer
      if (updates.isFreelancer !== undefined) {
        stylistUpdates.isFreelancer = updates.isFreelancer !== null ? updates.isFreelancer : undefined;
      }
      
      // Update timestamp
      stylistUpdates.updatedAt = serverTimestamp();
      
      // Recursively remove all undefined values (Firestore doesn't accept undefined)
      function removeUndefined(obj: any): any {
        if (obj === null || obj === undefined) {
          return obj;
        }
        
        if (Array.isArray(obj)) {
          return obj.map(removeUndefined).filter(item => item !== undefined);
        }
        
        if (typeof obj === 'object' && !(obj instanceof Date) && !(obj.toDate)) {
          const cleaned: any = {};
          Object.keys(obj).forEach(key => {
            const value = obj[key];
            if (value !== undefined) {
              cleaned[key] = removeUndefined(value);
            }
          });
          return cleaned;
        }
        
        return obj;
      }
      
      const cleanedUpdates = removeUndefined(stylistUpdates);
      
      console.log('Updating Firestore with:', JSON.stringify(cleanedUpdates, null, 2));
      console.log('Original updates object keys:', Object.keys(stylistUpdates));
      
      // Update the document
      await updateDoc(stylistRef, cleanedUpdates);
      
      // Return updated profile
      updatedProfile.updatedAt = new Date().toISOString();
      return updatedProfile;
    } catch (error: any) {
      console.error('❌ Error updating stylist profile:', error);
      console.error('Error code:', error?.code);
      console.error('Error message:', error?.message);
      
      // Log the exact field that's causing the issue
      if (error?.message) {
        const match = error.message.match(/field value: undefined \(found in field (\w+)/);
        if (match) {
          console.error('⚠️ Problem field:', match[1]);
        }
      }
      
      // Provide more helpful error message
      if (error?.message?.includes('undefined')) {
        const fieldMatch = error.message.match(/field (\w+)/);
        const fieldName = fieldMatch ? fieldMatch[1] : 'unknown';
        throw new Error(`Field "${fieldName}" has undefined value. This field needs to be set to null or removed.`);
      }
      
      throw error;
    }
  },

  /**
   * Get employee team member data from stylist document
   */
  async getEmployeeTeamMemberData(
    stylistId: string,
    teamMemberId: string,
    firebaseUid?: string
  ): Promise<StylistTeamMember | null> {
    try {
      console.log('🔍 getEmployeeTeamMemberData called with:', { stylistId, teamMemberId, firebaseUid });
      const stylistRef = doc(db, STYLISTS_COLLECTION, stylistId);
      const stylistSnap = await getDoc(stylistRef);
      
      if (!stylistSnap.exists()) {
        console.error('❌ Stylist document does not exist:', stylistId);
        return null;
      }
      
      const stylistData = stylistSnap.data() as StylistDocument;
      console.log('📄 Stylist data loaded:', {
        hasTeam: !!stylistData.team,
        teamLength: stylistData.team?.length || 0,
        teamIds: stylistData.team?.map(m => m.id) || [],
        lookingFor: teamMemberId,
      });
      
      // First, try to find by firebaseUid (most reliable)
      // firebaseUid might be in inviteCredentials.firebaseUid or directly in the member object
      let teamMember: StylistTeamMember | undefined;
      
      if (firebaseUid) {
        console.log('🔍 Trying to find by firebaseUid first:', firebaseUid);
        teamMember = stylistData.team?.find(m => {
          // Check both locations: direct firebaseUid and inviteCredentials.firebaseUid
          const directUid = (m as any).firebaseUid;
          const credentialsUid = (m as any).inviteCredentials?.firebaseUid;
          return directUid === firebaseUid || credentialsUid === firebaseUid;
        });
        if (teamMember) {
          console.log('✅ Found team member by firebaseUid:', teamMember);
        }
      }
      
      // If not found by firebaseUid, try to find by teamMemberId
      if (!teamMember) {
        console.log('🔍 Trying to find by teamMemberId:', teamMemberId);
        teamMember = stylistData.team?.find(m => m.id === teamMemberId);
        if (teamMember) {
          console.log('✅ Found team member by teamMemberId:', teamMember);
        }
      }
      
      // If still not found, log a warning but don't throw an error
      // The app might still work with null data, but this indicates a data mismatch
      if (!teamMember) {
        console.warn('⚠️ Team member not found by firebaseUid or teamMemberId:', {
          firebaseUid,
          teamMemberId,
          availableIds: stylistData.team?.map(m => m.id) || [],
          availableFirebaseUids: stylistData.team?.map(m => {
            const directUid = (m as any).firebaseUid;
            const credentialsUid = (m as any).inviteCredentials?.firebaseUid;
            return directUid || credentialsUid;
          }).filter(Boolean) || [],
        });
        console.warn('⚠️ This might indicate that teamMemberId in user document is outdated.');
        console.warn('⚠️ The app will continue to work, but employee data will be null.');
      } else {
        console.log('✅ Team member found:', {
          id: teamMember.id,
          name: teamMember.name,
          foundBy: firebaseUid && teamMember.firebaseUid === firebaseUid ? 'firebaseUid' : 'teamMemberId'
        });
      }
      
      return teamMember || null;
    } catch (error) {
      console.error('❌ Error getting employee team member data:', error);
      return null;
    }
  },
};

