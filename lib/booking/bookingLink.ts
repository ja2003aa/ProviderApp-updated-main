import Constants from 'expo-constants';

const DEFAULT_BOOKING_BASE = 'https://book.zaina-app.com';

export function getBookingWebBaseUrl(): string {
  const fromExtra = Constants.expoConfig?.extra?.bookingWebBaseUrl as string | undefined;
  if (fromExtra?.trim()) {
    return fromExtra.trim().replace(/\/$/, '');
  }
  return DEFAULT_BOOKING_BASE;
}

export function getStylistBookingUrl(stylistId: string): string {
  return `${getBookingWebBaseUrl()}/${stylistId}`;
}
