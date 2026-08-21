import { useCallback, useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { usePermissions } from './usePermissions';
import { publishSalonOnce } from '../lib/provider/publishSalon';

type PublishSnap = {
  isLive?: boolean;
  accountStatus?: string;
};

export function useSalonPublishGate(stylistId: string | null | undefined) {
  const { user } = useAuth();
  const { isAdmin, isEmployee } = usePermissions();
  const [snap, setSnap] = useState<PublishSnap | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!stylistId) {
      setSnap(null);
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'stylists', stylistId),
      (docSnap) => {
        if (!docSnap.exists()) {
          setSnap(null);
          return;
        }
        const data = docSnap.data();
        setSnap({
          isLive: data.isLive,
          accountStatus: data.accountStatus,
        });
      },
      (err) => {
        console.warn('useSalonPublishGate', err);
        setSnap(null);
      }
    );
    return () => unsub();
  }, [stylistId]);

  const isOwner = !!stylistId && isAdmin && !isEmployee && !!user;
  const setupUnlocked = snap?.accountStatus !== 'waiting_documents';
  const alreadyPublished = snap?.isLive !== false;
  const canPublish = isOwner && !!snap && setupUnlocked && snap.isLive === false;

  const publish = useCallback(async () => {
    if (!stylistId || !canPublish || publishing) return;
    setPublishing(true);
    setError(null);
    try {
      await publishSalonOnce(stylistId);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'تعذر نشر الصفحة. حاول مرة أخرى.';
      setError(message);
      throw err;
    } finally {
      setPublishing(false);
    }
  }, [canPublish, publishing, stylistId]);

  return useMemo(
    () => ({
      loading: !snap && !!stylistId,
      setupUnlocked,
      alreadyPublished,
      canPublish,
      publishing,
      error,
      publish,
    }),
    [alreadyPublished, canPublish, error, publish, publishing, setupUnlocked, snap, stylistId]
  );
}
