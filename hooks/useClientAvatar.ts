import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  loadClientAvatar,
  peekClientAvatar,
  resolveClientAvatarLookup,
  subscribeClientAvatarCache,
  type ClientAvatarLookup,
} from '../lib/avatar/clientAvatarService';
import { normalizeAvatarColorIndex } from '../lib/avatar/personAvatar';

type UseClientAvatarParams = ClientAvatarLookup & {
  clientId?: string | null;
  enabled?: boolean;
};

export function useClientAvatar(params: UseClientAvatarParams) {
  const { user } = useAuth();
  const stylistId = params.stylistId ?? user?.stylistId ?? null;
  const lookup = useMemo(
    () =>
      resolveClientAvatarLookup({
        clientId: params.clientId,
        userId: params.userId,
        salonClientId: params.salonClientId,
        stylistId,
      }),
    [params.clientId, params.userId, params.salonClientId, stylistId]
  );

  const [, bump] = useState(0);
  useEffect(() => subscribeClientAvatarCache(() => bump((value) => value + 1)), []);

  const cacheKey = lookup.userId || lookup.salonClientId || '';
  const enabled = params.enabled !== false && Boolean(cacheKey);

  useEffect(() => {
    if (!enabled) return;
    loadClientAvatar({
      userId: lookup.userId,
      salonClientId: lookup.salonClientId,
      stylistId,
      fallbackUrl: params.fallbackUrl,
      fallbackColorIndex: params.fallbackColorIndex,
    }).catch(() => undefined);
  }, [
    enabled,
    lookup.userId,
    lookup.salonClientId,
    stylistId,
    params.fallbackUrl,
    params.fallbackColorIndex,
  ]);

  const cached = enabled
    ? peekClientAvatar({
        userId: lookup.userId,
        salonClientId: lookup.salonClientId,
      })
    : null;

  const fallbackColorIndex = normalizeAvatarColorIndex(params.fallbackColorIndex);
  const fallbackUrl = params.fallbackUrl?.trim() || null;

  return {
    avatarUrl: cached?.loaded ? cached.avatarUrl ?? fallbackUrl : fallbackUrl,
    colorIndex: cached?.loaded
      ? cached.colorIndex ?? fallbackColorIndex
      : fallbackColorIndex,
    loading: enabled && !cached?.loaded,
    userId: lookup.userId ?? null,
    salonClientId: lookup.salonClientId ?? null,
  };
}
