import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';

export type PlatformSettings = {
  maintenanceMode: boolean;
  disableBookings: boolean;
  disablePayments: boolean;
  disableProviderRegistration: boolean;
  disableCustomerRegistration: boolean;
  forceAppUpdate: boolean;
};

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  maintenanceMode: false,
  disableBookings: false,
  disablePayments: false,
  disableProviderRegistration: false,
  disableCustomerRegistration: false,
  forceAppUpdate: false,
};

export const PLATFORM_SETTING_MESSAGES = {
  maintenance: 'التطبيق تحت الصيانة. نرجع قريب.',
  forceUpdate: 'يجب تحديث التطبيق للمتابعة.',
  bookings: 'الحجز متوقف مؤقتاً.',
  payments: 'الدفع متوقف مؤقتاً. حاولِ لاحقاً.',
  providerRegistration: 'التسجيل كخبيرة جديد متوقف مؤقتاً.',
};

function parsePlatformSettings(data: Record<string, unknown> | undefined): PlatformSettings {
  const raw = data && typeof data === 'object' ? data : {};
  return {
    maintenanceMode: raw.maintenanceMode === true,
    disableBookings: raw.disableBookings === true,
    disablePayments: raw.disablePayments === true,
    disableProviderRegistration: raw.disableProviderRegistration === true,
    disableCustomerRegistration: raw.disableCustomerRegistration === true,
    forceAppUpdate: raw.forceAppUpdate === true,
  };
}

const SETTINGS_DOC = doc(db, 'platformSettings', 'global');

export async function fetchPlatformSettings(): Promise<PlatformSettings> {
  try {
    const snap = await getDoc(SETTINGS_DOC);
    return parsePlatformSettings(snap.exists() ? (snap.data() as Record<string, unknown>) : {});
  } catch (error) {
    if (__DEV__) {
      console.warn('[platformSettings] fetch failed:', error);
    }
    return DEFAULT_PLATFORM_SETTINGS;
  }
}

export function subscribePlatformSettings(
  onData: (settings: PlatformSettings) => void,
  onError?: (error: Error) => void
) {
  return onSnapshot(
    SETTINGS_DOC,
    (snap) => {
      onData(parsePlatformSettings(snap.exists() ? (snap.data() as Record<string, unknown>) : {}));
    },
    (error) => {
      onError?.(error);
      onData(DEFAULT_PLATFORM_SETTINGS);
    }
  );
}

export async function assertBookingsEnabled(): Promise<void> {
  const settings = await fetchPlatformSettings();
  if (settings.disableBookings) {
    throw new Error(PLATFORM_SETTING_MESSAGES.bookings);
  }
}
