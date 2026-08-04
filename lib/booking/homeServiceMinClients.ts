/**
 * Minimum number of clients required for a home-service booking.
 * Studio/location bookings are not affected.
 *
 * Firestore: stylists/{stylistId}.homeServiceMinClients (number, optional)
 */

export const HOME_SERVICE_MIN_CLIENTS_FIELD = 'homeServiceMinClients' as const;

/** When unset in Firestore, a single client may book home service. */
export const DEFAULT_HOME_SERVICE_MIN_CLIENTS = 1;

export const MAX_HOME_SERVICE_MIN_CLIENTS = 50;

export function normalizeHomeServiceMinClients(
  value: unknown,
  fallback: number = DEFAULT_HOME_SERVICE_MIN_CLIENTS
): number {
  const parsed =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? parseInt(value.trim(), 10)
        : NaN;
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(MAX_HOME_SERVICE_MIN_CLIENTS, Math.floor(parsed));
}

export function resolveHomeServiceMinClients(stylist: {
  homeServiceMinClients?: unknown;
  serviceType?: string | null;
}): number {
  const serviceType = stylist.serviceType ?? 'both';
  if (serviceType === 'location') {
    return DEFAULT_HOME_SERVICE_MIN_CLIENTS;
  }
  return normalizeHomeServiceMinClients(stylist.homeServiceMinClients);
}

/** True when home-service booking may proceed with this client count. */
export function isHomeServiceClientCountAllowed(
  clientCount: number,
  minimum: number
): boolean {
  const count = Math.floor(clientCount);
  const min = normalizeHomeServiceMinClients(minimum);
  if (count < 1) return false;
  return count >= min;
}

export function getHomeServiceMinClientsBlockMessage(minimum: number): string {
  const min = normalizeHomeServiceMinClients(minimum);
  if (min <= 1) return '';
  return `الخدمة المنزلية تتطلب ${min} عميلات على الأقل في نفس الحجز.`;
}
