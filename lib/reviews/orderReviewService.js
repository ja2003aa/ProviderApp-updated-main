"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createClientOrderReview = exports.getProviderOrderReviewState = exports.getExistingClientOrderReview = exports.getOrderBookingsForStylist = exports.REVIEW_WINDOW_DAYS = void 0;
const firestore_1 = require("firebase/firestore");
const firebase_1 = require("../firebase");
exports.REVIEW_WINDOW_DAYS = 1;
const REVIEW_WINDOW_MS = exports.REVIEW_WINDOW_DAYS * 24 * 60 * 60 * 1000;
const normalizeDate = (value) => {
    if (!value)
        return null;
    if (typeof value === 'object' && value !== null && 'toDate' in value) {
        const maybe = value;
        if (typeof maybe.toDate === 'function')
            return maybe.toDate();
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
};
const dateFromBooking = (booking) => {
    return (normalizeDate(booking.completedAt) ||
        normalizeDate(booking.updatedAt) ||
        normalizeDate(booking.date));
};
const getOrderBookingsForStylist = async (orderId, stylistId) => {
    const bookingsRef = (0, firestore_1.collection)(firebase_1.db, 'bookings');
    const q = (0, firestore_1.query)(bookingsRef, (0, firestore_1.where)('orderId', '==', orderId), (0, firestore_1.where)('stylistId', '==', stylistId));
    const snap = await (0, firestore_1.getDocs)(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
};
exports.getOrderBookingsForStylist = getOrderBookingsForStylist;
const getExistingClientOrderReview = async (clientUserId, orderId) => {
    if (!clientUserId || !orderId)
        return null;
    const reviewsRef = (0, firestore_1.collection)(firebase_1.db, 'users', clientUserId, 'providerReviews');
    const q = (0, firestore_1.query)(reviewsRef, (0, firestore_1.where)('orderId', '==', orderId));
    const snap = await (0, firestore_1.getDocs)(q);
    if (snap.empty)
        return null;
    const docSnap = snap.docs[0];
    return { id: docSnap.id, ...docSnap.data() };
};
exports.getExistingClientOrderReview = getExistingClientOrderReview;
const getProviderOrderReviewState = async (orderId, stylistId) => {
    const empty = {
        eligible: false,
        reason: 'missing_data',
        bookings: [],
        expiresAt: null,
        alreadyReviewed: false,
        clientUserId: null,
        clientName: null,
    };
    if (!orderId || !stylistId)
        return empty;
    const bookings = await (0, exports.getOrderBookingsForStylist)(orderId, stylistId);
    if (bookings.length === 0) {
        return { ...empty, reason: 'no_bookings' };
    }
    const clientUserId = String(bookings[0].userId || '');
    const clientName = String(bookings[0].clientNameSnapshot || bookings[0].clientName || 'عميلة');
    const existing = clientUserId
        ? await (0, exports.getExistingClientOrderReview)(clientUserId, orderId)
        : null;
    if (existing) {
        return {
            eligible: false,
            reason: 'already_reviewed',
            bookings,
            expiresAt: null,
            alreadyReviewed: true,
            clientUserId,
            clientName,
        };
    }
    const orderSnap = await (0, firestore_1.getDoc)((0, firestore_1.doc)(firebase_1.db, 'orders', orderId));
    const orderData = orderSnap.exists() ? orderSnap.data() || {} : {};
    const allCompleted = orderData.allBookingsCompleted === true ||
        bookings.every((b) => b.bookingStatus === 'completed');
    if (!allCompleted) {
        return {
            eligible: false,
            reason: 'bookings_not_completed',
            bookings,
            expiresAt: null,
            alreadyReviewed: false,
            clientUserId,
            clientName,
        };
    }
    const completionDates = bookings.map(dateFromBooking).filter(Boolean);
    if (completionDates.length === 0) {
        return {
            eligible: false,
            reason: 'missing_completion_date',
            bookings,
            expiresAt: null,
            alreadyReviewed: false,
            clientUserId,
            clientName,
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
            clientUserId,
            clientName,
        };
    }
    return {
        eligible: true,
        reason: 'ok',
        bookings,
        expiresAt,
        alreadyReviewed: false,
        clientUserId,
        clientName,
    };
};
exports.getProviderOrderReviewState = getProviderOrderReviewState;
const createClientOrderReview = async (input) => {
    const { clientUserId, orderId, stylistId, rating } = input;
    if (!clientUserId || !orderId || !stylistId) {
        throw new Error('Missing required review fields');
    }
    if (rating < 1 || rating > 5) {
        throw new Error('Rating must be between 1 and 5');
    }
    const existing = await (0, exports.getExistingClientOrderReview)(clientUserId, orderId);
    if (existing) {
        throw new Error('ORDER_ALREADY_REVIEWED');
    }
    const reviewsRef = (0, firestore_1.collection)(firebase_1.db, 'users', clientUserId, 'providerReviews');
    const docRef = await (0, firestore_1.addDoc)(reviewsRef, {
        orderId,
        stylistId,
        clientUserId,
        authorId: input.authorId,
        authorName: input.authorName || 'مزود الخدمة',
        clientNameSnapshot: input.clientNameSnapshot || 'عميلة',
        rating,
        comment: input.comment?.trim() || '',
        reviewScope: 'order',
        createdAt: (0, firestore_1.serverTimestamp)(),
    });
    return docRef.id;
};
exports.createClientOrderReview = createClientOrderReview;
