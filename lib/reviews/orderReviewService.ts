import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import { normalizeAvatarColorIndex } from '../avatar/personAvatar';
import { resolveChatClientAvatarColorIndex } from '../avatar/clientAvatarFirestore';

export const REVIEW_WINDOW_DAYS = 1;
const REVIEW_WINDOW_MS = REVIEW_WINDOW_DAYS * 24 * 60 * 60 * 1000;

const normalizeDate = (value: unknown): Date | null => {
  if (!value) return null;
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    const maybe = value as { toDate?: () => Date };
    if (typeof maybe.toDate === 'function') return maybe.toDate();
  }
  const parsed = new Date(value as string | number);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const dateFromBooking = (booking: Record<string, unknown>) => {
  return (
    normalizeDate(booking.completedAt) ||
    normalizeDate(booking.updatedAt) ||
    normalizeDate(booking.date)
  );
};

const avatarFromBooking = (booking: Record<string, unknown>) => ({
  clientAvatarUrl:
    typeof booking.clientAvatarUrl === 'string' && booking.clientAvatarUrl.trim()
      ? booking.clientAvatarUrl.trim()
      : null,
  clientAvatarColorIndex: normalizeAvatarColorIndex(booking.clientAvatarColorIndex),
});

export const getOrderBookingsForStylist = async (orderId: string, stylistId: string) => {
  const bookingsRef = collection(db, 'bookings');
  const q = query(bookingsRef, where('orderId', '==', orderId), where('stylistId', '==', stylistId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as Array<
    Record<string, unknown> & { id: string }
  >;
};

export const getExistingClientOrderReview = async (
  clientUserId: string,
  orderId: string,
  stylistId: string
) => {
  if (!clientUserId || !orderId || !stylistId) return null;
  const reviewsRef = collection(db, 'users', clientUserId, 'providerReviews');
  const q = query(
    reviewsRef,
    where('orderId', '==', orderId),
    where('stylistId', '==', stylistId)
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const docSnap = snap.docs[0];
  return { id: docSnap.id, ...docSnap.data() };
};

export type ProviderOrderReviewState = {
  eligible: boolean;
  reason: string;
  bookings: Array<Record<string, unknown> & { id: string }>;
  expiresAt: Date | null;
  alreadyReviewed: boolean;
  clientUserId: string | null;
  clientName: string | null;
  clientAvatarUrl: string | null;
  clientAvatarColorIndex: number | null;
};

export const getProviderOrderReviewState = async (
  orderId: string,
  stylistId: string
): Promise<ProviderOrderReviewState> => {
  const empty: ProviderOrderReviewState = {
    eligible: false,
    reason: 'missing_data',
    bookings: [],
    expiresAt: null,
    alreadyReviewed: false,
    clientUserId: null,
    clientName: null,
    clientAvatarUrl: null,
    clientAvatarColorIndex: null,
  };

  if (!orderId || !stylistId) return empty;

  const bookings = await getOrderBookingsForStylist(orderId, stylistId);
  if (bookings.length === 0) {
    return { ...empty, reason: 'no_bookings' };
  }

  const clientUserId = String(bookings[0].userId || '');
  const clientName = String(
    bookings[0].clientNameSnapshot || bookings[0].clientName || 'عميلة'
  );
  const bookingAvatar = avatarFromBooking(bookings[0]);
  const clientAvatarUrl = bookingAvatar.clientAvatarUrl;
  const clientAvatarColorIndex =
    bookingAvatar.clientAvatarColorIndex !== null
      ? bookingAvatar.clientAvatarColorIndex
      : normalizeAvatarColorIndex(
          await resolveChatClientAvatarColorIndex({
            stylistId,
            userId: clientUserId,
          })
        );
  const clientIdentity = {
    clientUserId,
    clientName,
    clientAvatarUrl,
    clientAvatarColorIndex,
  };

  const existing = clientUserId
    ? await getExistingClientOrderReview(clientUserId, orderId, stylistId)
    : null;
  if (existing) {
    return {
      eligible: false,
      reason: 'already_reviewed',
      bookings,
      expiresAt: null,
      alreadyReviewed: true,
      ...clientIdentity,
    };
  }

  const orderSnap = await getDoc(doc(db, 'orders', orderId));
  const orderData = orderSnap.exists() ? orderSnap.data() || {} : {};

  const allCompleted =
    orderData.allBookingsCompleted === true ||
    bookings.every((b) => b.bookingStatus === 'completed');
  if (!allCompleted) {
    return {
      eligible: false,
      reason: 'bookings_not_completed',
      bookings,
      expiresAt: null,
      alreadyReviewed: false,
      ...clientIdentity,
    };
  }

  const completionDates = bookings.map(dateFromBooking).filter(Boolean) as Date[];
  if (completionDates.length === 0) {
    return {
      eligible: false,
      reason: 'missing_completion_date',
      bookings,
      expiresAt: null,
      alreadyReviewed: false,
      ...clientIdentity,
    };
  }

  const latestCompletion = completionDates.reduce((a, b) => (a > b ? a : b));
  const expiresAt = new Date(latestCompletion.getTime() + REVIEW_WINDOW_MS);
  if (new Date() > expiresAt) {
    return {
      eligible: false,
      reason: 'window_expired',
      bookings,
      expiresAt,
      alreadyReviewed: false,
      ...clientIdentity,
    };
  }

  return {
    eligible: true,
    reason: 'ok',
    bookings,
    expiresAt,
    alreadyReviewed: false,
    ...clientIdentity,
  };
};

export type CreateClientReviewInput = {
  orderId: string;
  stylistId: string;
  clientUserId: string;
  authorId: string;
  authorName: string;
  clientNameSnapshot?: string;
  rating: number;
  comment?: string;
};

export const createClientOrderReview = async (input: CreateClientReviewInput) => {
  const { clientUserId, orderId, stylistId, rating } = input;
  if (!clientUserId || !orderId || !stylistId) {
    throw new Error('Missing required review fields');
  }
  if (rating < 1 || rating > 5) {
    throw new Error('Rating must be between 1 and 5');
  }

  const existing = await getExistingClientOrderReview(clientUserId, orderId, stylistId);
  if (existing) {
    throw new Error('ORDER_ALREADY_REVIEWED');
  }

  const reviewsRef = collection(db, 'users', clientUserId, 'providerReviews');
  const docRef = await addDoc(reviewsRef, {
    orderId,
    stylistId,
    clientUserId,
    authorId: input.authorId,
    authorName: input.authorName || 'مزود الخدمة',
    clientNameSnapshot: input.clientNameSnapshot || 'عميلة',
    rating,
    comment: input.comment?.trim() || '',
    reviewScope: 'order',
    createdAt: serverTimestamp(),
  });
  return docRef.id;
};
