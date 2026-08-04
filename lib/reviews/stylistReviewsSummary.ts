import { collection, getDocs, orderBy, query } from 'firebase/firestore';
import { db } from '../firebase';

export type StylistReviewsSummary = {
  averageRating: number;
  count: number;
};

function extractRating(raw: Record<string, unknown>): number {
  const rawRating = Number(raw.rating ?? raw.stars ?? 0);
  return Number.isFinite(rawRating) ? Math.max(0, Math.min(5, rawRating)) : 0;
}

export async function fetchStylistReviewsSummary(
  stylistId: string
): Promise<StylistReviewsSummary> {
  if (!stylistId) {
    return { averageRating: 0, count: 0 };
  }

  const reviewsRef = collection(db, 'stylists', stylistId, 'reviews');
  let snapshot;
  try {
    snapshot = await getDocs(query(reviewsRef, orderBy('createdAt', 'desc')));
  } catch {
    snapshot = await getDocs(reviewsRef);
  }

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
