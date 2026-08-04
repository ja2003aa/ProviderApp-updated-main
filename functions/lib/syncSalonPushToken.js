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
exports.syncSalonPushToken = void 0;
const admin = __importStar(require("firebase-admin"));
const functions = __importStar(require("firebase-functions/v1"));
const firestore_1 = require("firebase-admin/firestore");
const SALON_PUSH_TOKENS = 'salonPushTokens';
function isValidExpoPushToken(token) {
    return typeof token === 'string' && token.startsWith('ExponentPushToken[');
}
async function resolveSalonIdsForUser(db, userId, userData) {
    const salonIds = new Set();
    const stylistIdField = String(userData.stylistId || '').trim();
    if (stylistIdField)
        salonIds.add(stylistIdField);
    const stylistSnap = await db.collection('stylists').doc(userId).get();
    if (stylistSnap.exists)
        salonIds.add(userId);
    return [...salonIds];
}
exports.syncSalonPushToken = functions.firestore
    .document('users/{userId}')
    .onWrite(async (change, context) => {
    const after = change.after.exists ? change.after.data() : null;
    if (!after)
        return;
    const token = after.expoPushToken;
    if (!isValidExpoPushToken(token))
        return;
    const userId = context.params.userId;
    const db = admin.firestore();
    const salonIds = await resolveSalonIdsForUser(db, userId, after);
    if (!salonIds.length)
        return;
    const batch = db.batch();
    for (const salonId of salonIds) {
        const ref = db.collection(SALON_PUSH_TOKENS).doc(salonId);
        batch.set(ref, {
            expoPushToken: token,
            [`tokens.${userId}`]: token,
            lastDeviceUserId: userId,
            expoPushTokenUpdatedAt: firestore_1.FieldValue.serverTimestamp(),
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
        }, { merge: true });
    }
    await batch.commit();
    functions.logger.info('[syncSalonPushToken] synced', { userId, salonIds });
});
//# sourceMappingURL=syncSalonPushToken.js.map