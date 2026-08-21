import { serverTimestamp, type FieldValue } from 'firebase/firestore';

export type ProviderProfile = {
  stylistId?: string;
  role?: 'admin' | 'expert' | 'employee';
  employeeRole?: 'admin' | 'employee';
  teamMemberId?: string;
  employeeId?: string;
  name?: string;
  email?: string;
  phone?: string;
  isActive?: boolean;
  mustChangePassword?: boolean;
  accountStatus?: string;
  registeredAt?: unknown;
  providerApp?: {
    registeredAt?: unknown;
    stylistId?: string;
  };
};

export type ClientProfile = {
  name?: string;
  email?: string;
  phoneNumber?: string;
  savedAddresses?: unknown[];
  profileImage?: string;
  photoURI?: string;
  address?: string;
  registeredAt?: unknown;
  clientApp?: {
    registeredAt?: unknown;
  };
  expoPushToken?: string;
};

type RawUserDoc = Record<string, unknown> | null | undefined;

function hasNonEmptyString(value: unknown): boolean {
  return Boolean(value && String(value).trim());
}

/** Read provider identity — nested `providerProfile` first, then legacy top-level fields. */
export function readProviderProfile(raw: RawUserDoc): ProviderProfile | null {
  if (!raw) return null;

  const nested = raw.providerProfile as ProviderProfile | undefined;
  if (nested && typeof nested === 'object') {
    const stylistId =
      (typeof nested.stylistId === 'string' && nested.stylistId.trim()) ||
      (typeof nested.providerApp?.stylistId === 'string' && nested.providerApp.stylistId.trim()) ||
      undefined;
    if (
      stylistId ||
      nested.providerApp?.registeredAt ||
      nested.registeredAt ||
      nested.employeeRole ||
      (nested.role === 'admin' && !raw.clientProfile)
    ) {
      return { ...nested, stylistId: stylistId || nested.stylistId };
    }
  }

  const legacyStylistId =
    typeof raw.stylistId === 'string' && raw.stylistId.trim() ? raw.stylistId : undefined;
  const legacyProviderApp = raw.providerApp as ProviderProfile['providerApp'];
  if (
    legacyStylistId ||
    legacyProviderApp?.registeredAt ||
    raw.employeeRole === 'admin' ||
    raw.employeeRole === 'employee' ||
    (raw.role === 'admin' && !raw.clientProfile && !raw.clientApp)
  ) {
    return {
      stylistId: legacyStylistId,
      role: raw.role as ProviderProfile['role'],
      employeeRole: raw.employeeRole as ProviderProfile['employeeRole'],
      teamMemberId: raw.teamMemberId as string | undefined,
      employeeId: raw.employeeId as string | undefined,
      name: (raw.name as string) || undefined,
      email: (raw.email as string) || undefined,
      phone: (raw.phone as string) || undefined,
      isActive: raw.isActive !== false,
      mustChangePassword: raw.mustChangePassword === true,
      accountStatus: raw.accountStatus as string | undefined,
      providerApp: legacyProviderApp,
      registeredAt: legacyProviderApp?.registeredAt,
    };
  }

  return null;
}

/** Prefer client registration name; never fall back to provider/salon root name. */
export function resolveClientDisplayName(
  raw: RawUserDoc,
  fallback?: string | null
): string {
  const client = readClientProfile(raw);
  if (hasNonEmptyString(client?.name)) {
    return String(client!.name).trim();
  }
  if (hasNonEmptyString(fallback)) {
    return String(fallback).trim();
  }
  // Only use root name when this doc is not a provider dual-role account.
  if (!readProviderProfile(raw) && hasNonEmptyString(raw?.name)) {
    return String(raw!.name).trim();
  }
  if (!readProviderProfile(raw) && hasNonEmptyString(raw?.displayName)) {
    return String(raw!.displayName).trim();
  }
  return 'عميلة';
}

export function resolveClientPhone(raw: RawUserDoc): string {
  const client = readClientProfile(raw);
  const fromClient = client?.phoneNumber;
  if (hasNonEmptyString(fromClient)) return String(fromClient).trim();
  if (hasNonEmptyString(raw?.phoneNumber)) return String(raw!.phoneNumber).trim();
  if (hasNonEmptyString(raw?.phone)) return String(raw!.phone).trim();
  return '';
}

/** Read client identity — nested `clientProfile` only (never inherit provider name). */
export function readClientProfile(raw: RawUserDoc): ClientProfile | null {
  if (!raw) return null;

  const nested = raw.clientProfile as ClientProfile | undefined;
  if (nested && typeof nested === 'object') {
    return { ...nested };
  }

  // Legacy: only treat as client if no provider markers on the doc.
  const provider = readProviderProfile(raw);
  if (provider?.stylistId || provider?.providerApp?.registeredAt) {
    return null;
  }

  if (
    raw.clientApp?.registeredAt ||
    Array.isArray(raw.savedAddresses) ||
    hasNonEmptyString(raw.phoneNumber) ||
    hasNonEmptyString(raw.name)
  ) {
    return {
      name: raw.name as string | undefined,
      email: raw.email as string | undefined,
      phoneNumber: raw.phoneNumber as string | undefined,
      savedAddresses: raw.savedAddresses as unknown[] | undefined,
      profileImage: raw.profileImage as string | undefined,
      photoURI: raw.photoURI as string | undefined,
      address: raw.address as string | undefined,
      clientApp: raw.clientApp as ClientProfile['clientApp'],
      registeredAt: (raw.clientApp as { registeredAt?: unknown })?.registeredAt,
      expoPushToken: raw.expoPushToken as string | undefined,
    };
  }

  return null;
}

export function hasProviderProfile(raw: RawUserDoc): boolean {
  return readProviderProfile(raw) != null;
}

export function hasClientProfile(raw: RawUserDoc): boolean {
  const client = readClientProfile(raw);
  if (!client) return false;
  if (client.clientApp?.registeredAt || client.registeredAt) return true;
  if (Array.isArray(client.savedAddresses) && client.savedAddresses.length > 0) return true;
  return hasNonEmptyString(client.name) && hasNonEmptyString(client.phoneNumber);
}

export function buildProviderProfileWrite(
  patch: ProviderProfile
): Record<string, unknown> {
  return {
    providerProfile: {
      ...patch,
      updatedAt: serverTimestamp(),
    },
    updatedAt: serverTimestamp(),
  };
}

export function buildClientProfileWrite(
  patch: ClientProfile
): Record<string, unknown> {
  return {
    clientProfile: {
      ...patch,
      updatedAt: serverTimestamp(),
    },
    updatedAt: serverTimestamp(),
  };
}

export function providerProfileToSessionUser(
  userId: string,
  provider: ProviderProfile,
  fallbackPhone?: string | null
) {
  let role: 'admin' | 'expert' = provider.role === 'expert' ? 'expert' : 'admin';
  if (provider.employeeRole === 'admin') {
    role = 'admin';
  } else if (provider.employeeRole === 'employee') {
    role = 'expert';
  }

  return {
    id: userId,
    name: provider.name || '',
    email: provider.email || '',
    phone: provider.phone || fallbackPhone || '',
    role,
    employeeRole: provider.employeeRole,
    teamMemberId: provider.teamMemberId,
    stylistId: provider.stylistId,
    employeeId: provider.employeeId,
    mustChangePassword: provider.mustChangePassword === true,
    isActive: provider.isActive !== false,
    createdAt: new Date().toISOString(),
    accountStatus: provider.accountStatus,
  };
}

export function clientProfileToView(userId: string, raw: RawUserDoc) {
  const client = readClientProfile(raw) || {};
  return {
    id: userId,
    name: client.name || '',
    email: client.email || '',
    phoneNumber: client.phoneNumber || (raw?.phoneNumber as string) || '',
    savedAddresses: client.savedAddresses || [],
    profileImage: client.profileImage,
    photoURI: client.photoURI,
    address: client.address,
    clientApp: client.clientApp,
    expoPushToken: client.expoPushToken || (raw?.expoPushToken as string),
  };
}

/** One-time shape for migrating legacy flat fields into nested profiles. */
export function buildMigrationPayload(raw: Record<string, unknown>): Record<string, unknown> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  const provider = readProviderProfile(raw);
  const client = readClientProfile(raw);

  if (provider && !raw.providerProfile) {
    payload.providerProfile = {
      ...provider,
      migratedAt: serverTimestamp(),
    };
  }

  if (client && !raw.clientProfile) {
    payload.clientProfile = {
      ...client,
      migratedAt: serverTimestamp(),
    };
  }

  if (typeof raw.phoneNumber === 'string' && raw.phoneNumber) {
    payload.phoneNumber = raw.phoneNumber;
  }

  return payload;
}

export type { FieldValue };
