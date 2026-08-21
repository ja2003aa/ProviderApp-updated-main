/**
 * Minimum number of clients required for a travel booking.
 * Local home and studio bookings are not affected.
 *
 * Firestore: stylists/{stylistId}.travelMinClients (number, optional)
 */

export const TRAVEL_MIN_CLIENTS_FIELD = 'travelMinClients' as const;

/** When unset in Firestore, a single client may request travel booking. */
export const DEFAULT_TRAVEL_MIN_CLIENTS = 1;

export const MAX_TRAVEL_MIN_CLIENTS = 50;

export function normalizeTravelMinClients(
  value: unknown,
  fallback: number = DEFAULT_TRAVEL_MIN_CLIENTS
): number {
  const parsed =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? parseInt(value.trim(), 10)
        : NaN;
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(MAX_TRAVEL_MIN_CLIENTS, Math.floor(parsed));
}

export function resolveTravelMinClients(stylist: {
  travelMinClients?: unknown;
  serviceType?: string | null;
}): number {
  const serviceType = stylist.serviceType ?? 'both';
  if (serviceType === 'location') {
    return DEFAULT_TRAVEL_MIN_CLIENTS;
  }
  return normalizeTravelMinClients(stylist.travelMinClients);
}

/** True when travel booking may proceed with this client count. */
export function isTravelClientCountAllowed(
  clientCount: number,
  minimum: number
): boolean {
  const count = Math.floor(clientCount);
  const min = normalizeTravelMinClients(minimum);
  if (count < 1) return false;
  return count >= min;
}

export function getTravelMinClientsBlockMessage(minimum: number): string {
  const min = normalizeTravelMinClients(minimum);
  if (min <= 1) return '';
  if (min === 2) {
    return 'حجز السفر يتطلب عميلتين على الأقل في نفس الطلب.';
  }
  return `حجز السفر يتطلب ${min} عميلات على الأقل في نفس الطلب.`;
}
