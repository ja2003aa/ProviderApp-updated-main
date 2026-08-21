import { serverTimestamp } from 'firebase/firestore';
import { hasProviderProfile, readProviderProfile } from '../user/userProfileSchema';

type UserProfileData = Record<string, unknown> | null | undefined;

export function hasProviderAppAccount(data: UserProfileData): boolean {
  return hasProviderProfile(data);
}

export function providerAppRegistrationPatch(stylistId: string) {
  return {
    registeredAt: serverTimestamp(),
    providerApp: {
      registeredAt: serverTimestamp(),
      stylistId,
    },
  };
}

export function getProviderStylistId(data: UserProfileData): string | undefined {
  return readProviderProfile(data)?.stylistId;
}
