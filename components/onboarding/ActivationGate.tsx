import React, { useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { AccountActivationModal } from './AccountActivationModal';

type StylistGateData = {
  accountStatus?: string;
  isLive?: boolean;
  ownerName?: string;
  name?: string;
  businessType?: string;
  city?: string;
};

/**
 * Watches the current provider's stylist document and overlays the
 * account-activation modal whenever:
 *   - `accountStatus === "waiting_documents"`, OR
 *   - `isLive === false` (explicit; legacy docs without `isLive` are ignored).
 *
 * Renders nothing for employees, customers, or providers without a stylistId.
 */
export function ActivationGate() {
  const { user, signOut } = useAuth();
  const stylistId = user?.stylistId;

  const [stylist, setStylist] = useState<StylistGateData | null>(null);

  useEffect(() => {
    if (!stylistId) {
      setStylist(null);
      return;
    }

    const ref = doc(db, 'stylists', stylistId);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) {
          setStylist(null);
          return;
        }
        const d = snap.data() as Partial<StylistGateData>;
        setStylist({
          accountStatus: d.accountStatus,
          isLive: d.isLive,
          ownerName: d.ownerName,
          name: d.name,
          businessType: d.businessType,
          city: d.city,
        });
      },
      (err) => {
        // Permission errors during sign-out are normal; just stop showing the modal.
        console.warn('ActivationGate snapshot error:', err);
        setStylist(null);
      }
    );

    return () => unsub();
  }, [stylistId]);

  // Only providers (admins with a stylistId) get the activation gate.
  const isProvider = !!stylistId && user?.role === 'admin';

  const shouldShow = useMemo(() => {
    if (!isProvider || !stylist) return false;
    if (stylist.accountStatus === 'waiting_documents') return true;
    if (stylist.isLive === false) return true;
    return false;
  }, [isProvider, stylist]);

  if (!shouldShow || !stylistId) {
    return null;
  }

  return (
    <AccountActivationModal
      visible
      context={{
        stylistId,
        ownerName: stylist?.ownerName || user?.name,
        businessName: stylist?.name,
        businessType: stylist?.businessType,
        city: stylist?.city,
      }}
      onSignOut={signOut}
    />
  );
}
