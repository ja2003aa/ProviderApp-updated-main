import {
  deleteField,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { StudioPrivateLocation, StudioPrivateLocationInput } from './studio-private-location';
import {
  STUDIO_PRIVATE_COLLECTION,
  STUDIO_PRIVATE_LOCATION_DOC,
} from './studio-private-location';

const STYLISTS_COLLECTION = 'stylists';

function studioPrivateLocationRef(stylistId: string) {
  return doc(
    db,
    STYLISTS_COLLECTION,
    stylistId,
    STUDIO_PRIVATE_COLLECTION,
    STUDIO_PRIVATE_LOCATION_DOC
  );
}

function normalizeCoords(
  coords: StudioPrivateLocationInput['coords']
): StudioPrivateLocation['coords'] {
  if (
    coords &&
    typeof coords.latitude === 'number' &&
    typeof coords.longitude === 'number'
  ) {
    return { latitude: coords.latitude, longitude: coords.longitude };
  }
  return null;
}

export async function getStudioPrivateLocation(
  stylistId: string
): Promise<StudioPrivateLocation | null> {
  const snap = await getDoc(studioPrivateLocationRef(stylistId));
  if (!snap.exists()) return null;

  const data = snap.data();
  return {
    coords: normalizeCoords(data.coords),
    address: typeof data.address === 'string' ? data.address : null,
  };
}

export async function saveStudioPrivateLocation(
  stylistId: string,
  input: StudioPrivateLocationInput
): Promise<void> {
  const ref = studioPrivateLocationRef(stylistId);
  const existing = await getDoc(ref);

  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (input.coords !== undefined) {
    payload.coords = normalizeCoords(input.coords);
  }
  if (input.address !== undefined) {
    payload.address = input.address?.trim() || null;
  }

  if (existing.exists()) {
    await updateDoc(ref, payload);
    return;
  }

  await setDoc(ref, {
    coords: input.coords !== undefined ? normalizeCoords(input.coords) : null,
    address: input.address !== undefined ? input.address?.trim() || null : null,
    updatedAt: serverTimestamp(),
  });
}

/** Move legacy public coords into private storage and strip them from the public doc. */
export async function migrateLegacyStudioLocationToPrivate(
  stylistId: string,
  legacy: StudioPrivateLocationInput
): Promise<StudioPrivateLocation> {
  const coords = normalizeCoords(legacy.coords);
  const address = legacy.address?.trim() || null;

  await saveStudioPrivateLocation(stylistId, { coords, address });

  const stylistRef = doc(db, STYLISTS_COLLECTION, stylistId);
  await updateDoc(stylistRef, { coords: deleteField() });

  return { coords, address };
}

export async function attachStudioPrivateLocationToProfile<
  T extends { coords?: StudioPrivateLocation['coords']; address?: string | null },
>(stylistId: string, profile: T, legacyPublicCoords?: StudioPrivateLocation['coords']): Promise<T> {
  let privateLocation = await getStudioPrivateLocation(stylistId);

  if (!privateLocation && legacyPublicCoords) {
    privateLocation = await migrateLegacyStudioLocationToPrivate(stylistId, {
      coords: legacyPublicCoords,
      address: profile.address ?? null,
    });
  }

  if (!privateLocation) {
    return { ...profile, coords: null, address: profile.address ?? null };
  }

  return {
    ...profile,
    coords: privateLocation.coords,
    address: privateLocation.address ?? profile.address ?? null,
  };
}
