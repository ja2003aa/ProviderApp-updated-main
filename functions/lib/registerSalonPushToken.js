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
exports.registerSalonPushToken = void 0;
const admin = __importStar(require("firebase-admin"));
const firestore_1 = require("firebase-admin/firestore");
const https_1 = require("firebase-functions/v2/https");
const chatPush_1 = require("./chatPush");
const SALON_PUSH_TOKENS = 'salonPushTokens';
function isValidExpoPushToken(token) {
    return typeof token === 'string' && token.startsWith('ExponentPushToken[');
}
exports.registerSalonPushToken = (0, https_1.onCall)({ region: 'us-central1' }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'يجب تسجيل الدخول');
    }
    const uid = request.auth.uid;
    const data = (request.data || {});
    const expoPushToken = String(data.expoPushToken || '').trim();
    if (!isValidExpoPushToken(expoPushToken)) {
        throw new https_1.HttpsError('invalid-argument', 'توكن الإشعارات غير صالح');
    }
    const db = admin.firestore();
    const userSnap = await db.collection('users').doc(uid).get();
    const userData = userSnap.exists ? userSnap.data() : {};
    let salonId = String(data.stylistId || userData.stylistId || '').trim();
    if (!salonId) {
        const stylistSnap = await db.collection('stylists').doc(uid).get();
        if (stylistSnap.exists)
            salonId = uid;
    }
    if (!salonId) {
        throw new https_1.HttpsError('failed-precondition', 'تعذر تحديد حساب الصالون');
    }
    const isStaff = await (0, chatPush_1.isSalonStaffForStylist)(db, uid, salonId);
    if (!isStaff && uid !== salonId) {
        throw new https_1.HttpsError('permission-denied', 'غير مصرح بتسجيل التوكن لهذا الصالون');
    }
    const payload = {
        expoPushToken,
        expoPushTokenUpdatedAt: firestore_1.FieldValue.serverTimestamp(),
        updatedAt: firestore_1.FieldValue.serverTimestamp(),
    };
    const batch = db.batch();
    batch.set(db.collection('users').doc(uid), payload, { merge: true });
    batch.set(db.collection(SALON_PUSH_TOKENS).doc(salonId), {
        ...payload,
        [`tokens.${uid}`]: expoPushToken,
        lastDeviceUserId: uid,
    }, { merge: true });
    batch.set(db.collection('stylists').doc(salonId), payload, { merge: true });
    await batch.commit();
    return { ok: true, salonId, userId: uid };
});
//# sourceMappingURL=registerSalonPushToken.js.map