import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';

const STYLISTS = 'stylists';

/**
 * First publish only. Firestore rules reject unpublish and a second publish.
 */
export async function publishSalonOnce(stylistId: string): Promise<void> {
  const trimmed = stylistId.trim();
  if (!trimmed) throw new Error('Missing salon id');

  await updateDoc(doc(db, STYLISTS, trimmed), {
    isLive: true,
    publishedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}
