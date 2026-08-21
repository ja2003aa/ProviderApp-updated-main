/** Canonical salon id field on bookings/orders. Writes use `stylistId` only. */
export const STYLIST_ID_QUERY_FIELDS = ['stylistId', 'stylistID'] as const;

export type StylistIdField = (typeof STYLIST_ID_QUERY_FIELDS)[number];

export function resolveStylistId(
  record: Record<string, unknown> | null | undefined
): string {
  if (!record) return '';
  return String(record.stylistId || record.stylistID || '').trim();
}
