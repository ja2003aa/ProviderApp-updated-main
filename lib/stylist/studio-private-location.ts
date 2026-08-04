/**
 * Studio location stored outside the public stylist document.
 * Public profile exposes city + area only; precise coords/address live here.
 */

export const STUDIO_PRIVATE_COLLECTION = 'private';
export const STUDIO_PRIVATE_LOCATION_DOC = 'location';

export type StudioPrivateLocation = {
  coords: { latitude: number; longitude: number } | null;
  address: string | null;
  updatedAt?: string;
};

export type StudioPrivateLocationInput = {
  coords?: { latitude: number; longitude: number } | null;
  address?: string | null;
};
