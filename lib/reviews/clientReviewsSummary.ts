import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../firebase';

export type ClientReviewsSummary = {
  averageRating: number;
  count: number;
};

function extractRating(raw: Record<string, unknown>): number {
  const rawRating = Number(raw.rating ?? raw.stars ?? 0);
  return Number.isFinite(rawRating) ? Math.max(0, Math.min(5, rawRating)) : 0;
}

export async function fetchClientReviewsSummary(
  clientUserId: string,
  stylistId: string
): Promise<ClientReviewsSummary> {
  if (!clientUserId || !stylistId) {
    return { averageRating: 0, count: 0 };
  }

  const reviewsRef = collection(db, 'users', clientUserId, 'providerReviews');
  // Firestore rules allow salon staff only when resource.data.stylistId matches;
  // queries must filter by stylistId or reads fail with permission-denied.
  const snapshot = await getDocs(
    query(reviewsRef, where('stylistId', '==', stylistId))
  );

  const ratings = snapshot.docs.map((docSnap) =>
    extractRating(docSnap.data() as Record<string, unknown>)
  );
  if (!ratings.length) {
    return { averageRating: 0, count: 0 };
  }

  const total = ratings.reduce((sum, rating) => sum + rating, 0);
  return {
    averageRating: total / ratings.length,
    count: ratings.length,
  };
}

export async function fetchClientReviewsSummaries(
  clientUserIds: string[],
  stylistId: string
): Promise<Map<string, ClientReviewsSummary>> {
  const uniqueIds = [...new Set(clientUserIds.map((id) => id?.trim()).filter(Boolean))];
  const entries = await Promise.all(
    uniqueIds.map(async (userId) => {
      try {
        const summary = await fetchClientReviewsSummary(userId, stylistId);
        return [userId, summary] as const;
      } catch (error) {
        console.warn('fetchClientReviewsSummary failed:', userId, error);
        return [userId, { averageRating: 0, count: 0 }] as const;
      }
    })
  );
  return new Map(entries);
}
