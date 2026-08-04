"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.getStudioLocationForBooking = void 0;
const admin = __importStar(require("firebase-admin"));
const https_1 = require("firebase-functions/v2/https");
const studioLocationLogic_1 = require("./studioLocationLogic");
const STYLISTS = 'stylists';
const BOOKINGS = 'bookings';
const PRIVATE_COLLECTION = 'private';
const LOCATION_DOC = 'location';
async function loadStudioPrivateLocation(stylistId) {
    const db = admin.firestore();
    const privateSnap = await db
        .collection(STYLISTS)
        .doc(stylistId)
        .collection(PRIVATE_COLLECTION)
        .doc(LOCATION_DOC)
        .get();
    if (privateSnap.exists) {
        const data = privateSnap.data() || {};
        return {
            coords: (0, studioLocationLogic_1.normalizeStudioCoords)(data.coords),
            address: typeof data.address === 'string' ? data.address : null,
        };
    }
    const stylistSnap = await db.collection(STYLISTS).doc(stylistId).get();
    if (!stylistSnap.exists)
        return null;
    const legacyCoords = (0, studioLocationLogic_1.normalizeStudioCoords)(stylistSnap.data()?.coords);
    if (!legacyCoords)
        return null;
    return {
        coords: legacyCoords,
        address: null,
    };
}
/**
 * Returns the artist's precise studio location only when:
 * - caller owns the booking
 * - booking is confirmed or in progress (studio visit)
 * - booking is not a home-service visit
 */
exports.getStudioLocationForBooking = (0, https_1.onCall)({ region: 'us-central1' }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'يجب تسجيل الدخول');
    }
    const data = (request.data || {});
    const bookingId = String(data.bookingId || '').trim();
    if (!bookingId) {
        throw new https_1.HttpsError('invalid-argument', 'bookingId مطلوب');
    }
    const db = admin.firestore();
    const bookingSnap = await db.collection(BOOKINGS).doc(bookingId).get();
    if (!bookingSnap.exists) {
        throw new https_1.HttpsError('not-found', 'الحجز غير موجود');
    }
    const booking = bookingSnap.data();
    const userId = String(booking.userId || '').trim();
    if (userId !== request.auth.uid) {
        throw new https_1.HttpsError('permission-denied', 'لا يمكن عرض موقع هذا الحجز');
    }
    if (!(0, studioLocationLogic_1.canRevealStudioLocationForBooking)(booking)) {
        throw new https_1.HttpsError('failed-precondition', 'موقع الاستوديو متاح فقط لحجوزات الاستوديو المؤكدة أو الجارية');
    }
    const stylistId = (0, studioLocationLogic_1.bookingStylistId)(booking);
    if (!stylistId) {
        throw new https_1.HttpsError('failed-precondition', 'بيانات الحجز غير مكتملة');
    }
    const location = await loadStudioPrivateLocation(stylistId);
    if (!location?.coords && !location?.address) {
        throw new https_1.HttpsError('not-found', 'موقع الاستوديو غير متوفر');
    }
    return {
        coords: location.coords,
        address: location.address,
    };
});
//# sourceMappingURL=getStudioLocationForBooking.js.map