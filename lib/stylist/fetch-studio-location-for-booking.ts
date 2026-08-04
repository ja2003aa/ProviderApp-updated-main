import { getFunctions, httpsCallable } from 'firebase/functions';

export type StudioLocationForBooking = {
  coords: { latitude: number; longitude: number } | null;
  address: string | null;
};

/**
 * Client app: fetch precise studio location for a confirmed/in-progress studio booking.
 * Requires Firebase Auth. Throws if booking is home-service, not confirmed, or completed.
 */
export async function fetchStudioLocationForBooking(
  bookingId: string
): Promise<StudioLocationForBooking> {
  const callable = httpsCallable<{ bookingId: string }, StudioLocationForBooking>(
    getFunctions(undefined, 'us-central1'),
    'getStudioLocationForBooking'
  );
  const result = await callable({ bookingId });
  return result.data;
}
