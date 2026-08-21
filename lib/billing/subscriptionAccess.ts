import type { SubscriptionStatus } from './stylistBillingApi';

/** Subscription has ended — hide from clients and stop new bookings. */
const LAPSED_STATUSES: ReadonlySet<string> = new Set(['suspended', 'cancelled']);

export const NEW_BOOKING_BLOCKED_MESSAGE =
  'لا يمكن إضافة حجز جديد بعد انتهاء الاشتراك. جددي الاشتراك أولاً.';

export function isSubscriptionLapsed(
  status: SubscriptionStatus | string | null | undefined
): boolean {
  return typeof status === 'string' && LAPSED_STATUSES.has(status);
}

/**
 * First-time documents gate only. Do not use `isLive` here.
 * `isLive` means published to customers — it must not lock the provider app.
 * App lock after unpaid lapsed subscription is `resolveSubscriptionAccessMode`.
 */
export function isOnboardingActivationGate(
  stylist: { accountStatus?: string } | null | undefined
): boolean {
  return stylist?.accountStatus === 'waiting_documents';
}

export type SubscriptionAccessMode = 'ok' | 'banner' | 'locked';

/**
 * `banner` keeps the app usable until the last booked appointment ends, so a stylist
 * can still serve clients who booked while she was subscribed. `locked` starts once
 * nothing is left. Unknown booking data fails open to `banner` — never lock someone
 * out because a read failed.
 */
export function resolveSubscriptionAccessMode(params: {
  lapsed: boolean;
  lastBookingEndMs: number | null;
  bookingsKnown: boolean;
  nowMs: number;
}): SubscriptionAccessMode {
  if (!params.lapsed) return 'ok';
  if (!params.bookingsKnown) return 'banner';
  if (params.lastBookingEndMs != null && params.lastBookingEndMs > params.nowMs) {
    return 'banner';
  }
  return 'locked';
}
