import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from './AuthContext';
import {
  isOnboardingActivationGate,
  isSubscriptionLapsed,
  resolveSubscriptionAccessMode,
  type SubscriptionAccessMode,
} from '../lib/billing/subscriptionAccess';
import { fetchLastClientBookingEndMs } from '../lib/billing/clientBookingWindow';
import { openBillingPortal } from '../lib/billing/billingPortal';
import { readStylistBillingSummary } from '../lib/billing/stylistBillingApi';
import { usePermissions } from '../hooks/usePermissions';

export type { SubscriptionAccessMode };

type StylistAccessSnap = {
  accountStatus?: string;
  isLive?: boolean;
  billing?: Record<string, unknown> | null;
};

type SubscriptionAccessValue = {
  mode: SubscriptionAccessMode;
  lapsed: boolean;
  canCreateNewBookings: boolean;
  loading: boolean;
  isOwner: boolean;
  openBillingPortal: () => void;
};

const SubscriptionAccessContext = createContext<SubscriptionAccessValue | undefined>(
  undefined
);

export function SubscriptionAccessProvider({ children }: { children: ReactNode }) {
  const { user, firebaseUser } = useAuth();
  const { isAdmin } = usePermissions();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const stylistId = user?.stylistId || user?.id || null;

  const [stylist, setStylist] = useState<StylistAccessSnap | null>(null);
  const [stylistLoading, setStylistLoading] = useState(false);

  useEffect(() => {
    if (!firebaseUser || !stylistId) {
      setStylist(null);
      setStylistLoading(false);
      return;
    }

    setStylistLoading(true);
    const unsub = onSnapshot(
      doc(db, 'stylists', stylistId),
      (snap) => {
        if (!snap.exists()) {
          setStylist(null);
          setStylistLoading(false);
          return;
        }
        const d = snap.data() as StylistAccessSnap;
        setStylist({
          accountStatus: d.accountStatus,
          isLive: d.isLive,
          billing: d.billing ?? null,
        });
        setStylistLoading(false);
      },
      (err) => {
        console.warn('SubscriptionAccess snapshot error:', err);
        setStylist(null);
        setStylistLoading(false);
      }
    );
    return () => unsub();
  }, [firebaseUser, stylistId]);

  const billing = readStylistBillingSummary(stylist);
  const onboarding = isOnboardingActivationGate(stylist);
  const lapsed = !!stylistId && !onboarding && isSubscriptionLapsed(billing.status);

  // Scanning the salon's bookings is only needed to decide banner vs. full lock,
  // so it stays off entirely while the subscription is healthy. New bookings are
  // blocked once lapsed, so the last end time cannot move and one read is enough.
  const [lastBookingEndMs, setLastBookingEndMs] = useState<number | null>(null);
  const [bookingsKnown, setBookingsKnown] = useState(false);

  useEffect(() => {
    if (!lapsed || !stylistId) {
      setLastBookingEndMs(null);
      setBookingsKnown(false);
      return;
    }

    let cancelled = false;
    fetchLastClientBookingEndMs(stylistId)
      .then((endMs) => {
        if (cancelled) return;
        setLastBookingEndMs(endMs);
        setBookingsKnown(true);
      })
      .catch((err) => {
        if (cancelled) return;
        console.warn('SubscriptionAccess bookings lookup failed:', err);
        setLastBookingEndMs(null);
        setBookingsKnown(false);
      });

    return () => {
      cancelled = true;
    };
  }, [lapsed, stylistId]);

  // Only a lapsed account needs the clock: it flips banner to full lock the minute
  // the last appointment ends. Ticking for everyone would re-render the whole tree.
  useEffect(() => {
    if (!lapsed) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(id);
  }, [lapsed]);

  const mode: SubscriptionAccessMode = useMemo(
    () =>
      resolveSubscriptionAccessMode({
        lapsed,
        lastBookingEndMs,
        bookingsKnown,
        nowMs,
      }),
    [lapsed, lastBookingEndMs, bookingsKnown, nowMs]
  );

  const openPortal = useCallback(() => {
    void openBillingPortal();
  }, []);

  const value = useMemo<SubscriptionAccessValue>(
    () => ({
      mode,
      lapsed,
      canCreateNewBookings: !lapsed,
      loading: stylistLoading || (lapsed && !bookingsKnown),
      isOwner: isAdmin,
      openBillingPortal: openPortal,
    }),
    [mode, lapsed, stylistLoading, bookingsKnown, isAdmin, openPortal]
  );

  return (
    <SubscriptionAccessContext.Provider value={value}>
      {children}
    </SubscriptionAccessContext.Provider>
  );
}

export function useSubscriptionAccess(): SubscriptionAccessValue {
  const ctx = useContext(SubscriptionAccessContext);
  if (!ctx) {
    return {
      mode: 'ok',
      lapsed: false,
      canCreateNewBookings: true,
      loading: false,
      isOwner: false,
      openBillingPortal: () => {},
    };
  }
  return ctx;
}
