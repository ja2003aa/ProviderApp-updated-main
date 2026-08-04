import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import {
  ensureClientAvatarColorIndex,
  getClientAvatarColorIndex,
  resolveChatClientAvatarColorIndex,
} from './clientAvatarFirestore';
import { normalizeAvatarColorIndex, resolveUserAvatarUrl } from './personAvatar';

export type ClientAvatarData = {
  avatarUrl: string | null;
  colorIndex: number | null;
};

type CacheEntry = ClientAvatarData & { loaded: boolean };

export type ClientAvatarLookup = {
  userId?: string | null;
  salonClientId?: string | null;
  stylistId?: string | null;
  fallbackUrl?: string | null;
  fallbackColorIndex?: number | null;
};

function makeCacheKey(userId?: string | null, salonClientId?: string | null): string {
  if (userId?.trim()) return `u:${userId.trim()}`;
  if (salonClientId?.trim()) return `c:${salonClientId.trim()}`;
  return '';
}

const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<CacheEntry>>();
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

export function subscribeClientAvatarCache(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function peekClientAvatar(params: {
  userId?: string | null;
  salonClientId?: string | null;
}): CacheEntry | null {
  const key = makeCacheKey(params.userId, params.salonClientId);
  if (!key) return null;
  return cache.get(key) ?? null;
}

export function primeClientAvatarCache(
  params: { userId?: string | null; salonClientId?: string | null },
  data: ClientAvatarData
): void {
  const entry: CacheEntry = {
    avatarUrl: data.avatarUrl ?? null,
    colorIndex: normalizeAvatarColorIndex(data.colorIndex),
    loaded: true,
  };

  const keys = new Set<string>();
  const userKey = makeCacheKey(params.userId, null);
  const salonKey = makeCacheKey(null, params.salonClientId);
  if (userKey) keys.add(userKey);
  if (salonKey) keys.add(salonKey);

  if (keys.size === 0) return;

  keys.forEach((key) => cache.set(key, entry));
  notifyListeners();
}

async function fetchUserAvatarUrl(userId: string): Promise<string | null> {
  try {
    const snap = await getDoc(doc(db, 'users', userId));
    if (!snap.exists()) return null;
    return resolveUserAvatarUrl(snap.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

async function fetchSalonClientRecord(salonClientId: string): Promise<{
  userId: string | null;
  colorIndex: number | null;
}> {
  try {
    const snap = await getDoc(doc(db, 'clients', salonClientId));
    if (!snap.exists()) return { userId: null, colorIndex: null };
    const data = snap.data() as Record<string, unknown>;
    return {
      userId: typeof data.userId === 'string' && data.userId.trim() ? data.userId.trim() : null,
      colorIndex: normalizeAvatarColorIndex(data.avatarColorIndex),
    };
  } catch {
    return { userId: null, colorIndex: null };
  }
}

function storeCacheEntry(
  userId: string | null,
  salonClientId: string | null,
  entry: CacheEntry
) {
  const keys = new Set<string>();
  const userKey = makeCacheKey(userId, null);
  const salonKey = makeCacheKey(null, salonClientId);
  if (userKey) keys.add(userKey);
  if (salonKey) keys.add(salonKey);
  keys.forEach((key) => cache.set(key, entry));
}

export async function loadClientAvatar(params: ClientAvatarLookup): Promise<CacheEntry> {
  const key = makeCacheKey(params.userId, params.salonClientId);
  if (!key) {
    return {
      avatarUrl: params.fallbackUrl?.trim() || null,
      colorIndex: normalizeAvatarColorIndex(params.fallbackColorIndex),
      loaded: true,
    };
  }

  const cached = cache.get(key);
  if (cached?.loaded) return cached;

  const pending = inflight.get(key);
  if (pending) return pending;

  const promise = (async (): Promise<CacheEntry> => {
    let userId = params.userId?.trim() || null;
    let salonClientId = params.salonClientId?.trim() || null;
    let avatarUrl = params.fallbackUrl?.trim() || null;
    let colorIndex = normalizeAvatarColorIndex(params.fallbackColorIndex);

    if (salonClientId) {
      const clientRecord = await fetchSalonClientRecord(salonClientId);
      if (!userId && clientRecord.userId) userId = clientRecord.userId;
      if (colorIndex === null && clientRecord.colorIndex !== null) {
        colorIndex = clientRecord.colorIndex;
      }
    }

    if (userId && !avatarUrl) {
      avatarUrl = await fetchUserAvatarUrl(userId);
    }

    if (colorIndex === null) {
      if (salonClientId) {
        colorIndex = await getClientAvatarColorIndex(salonClientId);
      }
      if (colorIndex === null && params.stylistId && userId) {
        colorIndex = await resolveChatClientAvatarColorIndex({
          stylistId: params.stylistId,
          userId,
        });
      }
      if (colorIndex === null && salonClientId) {
        colorIndex = await ensureClientAvatarColorIndex(salonClientId);
      }
    }

    const entry: CacheEntry = {
      avatarUrl,
      colorIndex,
      loaded: true,
    };

    storeCacheEntry(userId, salonClientId, entry);
    notifyListeners();
    return entry;
  })();

  inflight.set(key, promise);
  try {
    return await promise;
  } finally {
    inflight.delete(key);
  }
}

export async function prefetchClientAvatars(
  items: Array<{ userId?: string | null; salonClientId?: string | null }>,
  stylistId?: string | null
): Promise<void> {
  await Promise.all(
    items.map((item) =>
      loadClientAvatar({
        userId: item.userId,
        salonClientId: item.salonClientId,
        stylistId,
      }).catch(() => undefined)
    )
  );
}

export async function hydrateClientAvatarUrls<
  T extends { id: string; userId?: string | null; avatarColorIndex?: number | null }
>(clients: T[]): Promise<Array<T & { avatarUrl: string | null }>> {
  const userIds = [
    ...new Set(
      clients
        .map((client) => client.userId?.trim())
        .filter((userId): userId is string => Boolean(userId))
    ),
  ];

  const avatarByUserId = new Map<string, string | null>();
  await Promise.all(
    userIds.map(async (userId) => {
      const avatarUrl = await fetchUserAvatarUrl(userId);
      avatarByUserId.set(userId, avatarUrl);
      primeClientAvatarCache({ userId }, { avatarUrl, colorIndex: null });
    })
  );

  return clients.map((client) => {
    const avatarUrl = client.userId ? avatarByUserId.get(client.userId) ?? null : null;
    primeClientAvatarCache(
      { salonClientId: client.id, userId: client.userId ?? null },
      {
        avatarUrl,
        colorIndex: normalizeAvatarColorIndex(client.avatarColorIndex),
      }
    );
    return {
      ...client,
      avatarUrl,
    };
  });
}

export function clearClientAvatarCache(): void {
  cache.clear();
  inflight.clear();
  notifyListeners();
}

/** Infer lookup ids when only legacy `clientId` is available. */
export function resolveClientAvatarLookup(params: {
  clientId?: string | null;
  userId?: string | null;
  salonClientId?: string | null;
  stylistId?: string | null;
}): { userId?: string; salonClientId?: string } {
  if (params.userId?.trim()) {
    return {
      userId: params.userId.trim(),
      salonClientId: params.salonClientId?.trim() || undefined,
    };
  }

  if (params.salonClientId?.trim()) {
    return { salonClientId: params.salonClientId.trim() };
  }

  const clientId = params.clientId?.trim();
  if (!clientId) return {};

  if (params.stylistId && clientId.startsWith(`${params.stylistId}_`)) {
    return { salonClientId: clientId };
  }

  if (clientId.includes('_') && /^[^_]+_\+?\d/.test(clientId)) {
    return { salonClientId: clientId };
  }

  return { userId: clientId };
}
