import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  normalizeAvatarColorIndex,
  pickRandomAvatarColorIndex,
} from './personAvatar';

async function persistClientAvatarColorIndex(
  clientId: string,
  index: number
): Promise<number> {
  const clientRef = doc(db, 'clients', clientId);
  await updateDoc(clientRef, { avatarColorIndex: index });
  return index;
}

async function findClientIdByUser(stylistId: string, userId: string): Promise<string | null> {
  if (!stylistId || !userId) return null;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'clients'),
        where('stylistId', '==', stylistId),
        where('userId', '==', userId),
        limit(1)
      )
    );
    return snap.empty ? null : snap.docs[0].id;
  } catch {
    return null;
  }
}

/** Read persisted avatar color from a salon client document. */
export async function getClientAvatarColorIndex(
  clientId: string
): Promise<number | null> {
  if (!clientId) return null;
  try {
    const snap = await getDoc(doc(db, 'clients', clientId));
    if (!snap.exists()) return null;
    return normalizeAvatarColorIndex((snap.data() as Record<string, unknown>).avatarColorIndex);
  } catch {
    return null;
  }
}

/** Ensure a salon client has a stable avatar color saved in Firestore. */
export async function ensureClientAvatarColorIndex(
  clientId: string,
  existingIndex?: unknown
): Promise<number> {
  const current = normalizeAvatarColorIndex(existingIndex);
  if (current !== null) {
    if (existingIndex === undefined) {
      const stored = await getClientAvatarColorIndex(clientId);
      if (stored !== null) return stored;
    } else {
      return current;
    }
  }

  try {
    const snap = await getDoc(doc(db, 'clients', clientId));
    if (snap.exists()) {
      const stored = normalizeAvatarColorIndex(
        (snap.data() as Record<string, unknown>).avatarColorIndex
      );
      if (stored !== null) return stored;
    }
  } catch {
    // fall through to assign
  }

  const index = pickRandomAvatarColorIndex();
  try {
    await persistClientAvatarColorIndex(clientId, index);
  } catch (error) {
    console.warn('Could not persist client avatarColorIndex:', clientId, error);
  }
  return index;
}

/** Resolve avatar color for a chat client via clients collection, then chat cache. */
export async function resolveChatClientAvatarColorIndex(params: {
  stylistId?: string | null;
  userId?: string | null;
  clientId?: string | null;
  chatColorIndex?: unknown;
}): Promise<number> {
  const fromChat = normalizeAvatarColorIndex(params.chatColorIndex);
  if (fromChat !== null) return fromChat;

  if (params.clientId) {
    const fromClient = await getClientAvatarColorIndex(params.clientId);
    if (fromClient !== null) return fromClient;
  }

  if (params.stylistId && params.userId) {
    const clientId = await findClientIdByUser(params.stylistId, params.userId);
    if (clientId) {
      return ensureClientAvatarColorIndex(clientId);
    }
  }

  return pickRandomAvatarColorIndex();
}

/** Backfill missing avatar colors for loaded client profiles. */
export async function hydrateClientAvatarColors<
  T extends { id: string; avatarColorIndex?: number | null }
>(clients: T[]): Promise<T[]> {
  return Promise.all(
    clients.map(async (client) => {
      const current = normalizeAvatarColorIndex(client.avatarColorIndex);
      if (current !== null) {
        return { ...client, avatarColorIndex: current };
      }
      const index = await ensureClientAvatarColorIndex(client.id);
      return { ...client, avatarColorIndex: index };
    })
  );
}
