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
exports.onPaymentWrite = void 0;
const functions = __importStar(require("firebase-functions/v1"));
const admin = __importStar(require("firebase-admin"));
const luxon_1 = require("luxon");
const firestore_1 = require("firebase-admin/firestore");
// Helper: Convert timestamp to Riyadh day key (YYYY-MM-DD)
function getDayKey(ms) {
    return luxon_1.DateTime.fromMillis(ms, { zone: 'Asia/Riyadh' }).toFormat('yyyy-MM-dd');
}
// Get the daily metrics document reference
function getDailyMetricsDoc(dayKey) {
    return admin.firestore().collection('daily_metrics').doc(dayKey);
}
exports.onPaymentWrite = functions.firestore
    .document('payments/{paymentId}')
    .onWrite(async (change, context) => {
    const before = change.before.exists ? change.before.data() : null;
    const after = change.after.exists ? change.after.data() : null;
    // If document was deleted, we don't need to update aggregates
    if (!after)
        return;
    const paymentId = context.params.paymentId;
    const createdAt = after.createdAt;
    const amount = after.amount || 0;
    const status = after.status;
    if (!createdAt || typeof amount !== 'number') {
        console.log(`Skipping payment ${paymentId}: invalid createdAt or amount`);
        return;
    }
    const dayKey = getDayKey(createdAt);
    const dailyDoc = getDailyMetricsDoc(dayKey);
    try {
        // Handle status transitions
        if (before && before.status !== status) {
            // Status changed - need to reverse old status and add new status
            // Reverse the old status
            if (before.status === 'captured') {
                await dailyDoc.update({
                    revenueCaptured: firestore_1.FieldValue.increment(-(before.amount || 0))
                });
            }
            else if (before.status === 'refunded') {
                await dailyDoc.update({
                    refunds: firestore_1.FieldValue.increment(-(before.amount || 0))
                });
            }
            // Add the new status
            if (status === 'captured') {
                await dailyDoc.update({
                    revenueCaptured: firestore_1.FieldValue.increment(amount)
                });
            }
            else if (status === 'refunded') {
                await dailyDoc.update({
                    refunds: firestore_1.FieldValue.increment(amount)
                });
            }
        }
        else if (!before) {
            // New document - just add based on current status
            if (status === 'captured') {
                await dailyDoc.update({
                    revenueCaptured: firestore_1.FieldValue.increment(amount)
                });
            }
            else if (status === 'refunded') {
                await dailyDoc.update({
                    refunds: firestore_1.FieldValue.increment(amount)
                });
            }
        }
        else if (before.status === status && before.amount !== amount) {
            // Amount changed but status same - increment by difference
            const difference = amount - (before.amount || 0);
            if (status === 'captured') {
                await dailyDoc.update({
                    revenueCaptured: firestore_1.FieldValue.increment(difference)
                });
            }
            else if (status === 'refunded') {
                await dailyDoc.update({
                    refunds: firestore_1.FieldValue.increment(difference)
                });
            }
        }
        console.log(`Updated daily metrics for ${dayKey}, payment ${paymentId}`);
    }
    catch (error) {
        console.error(`Error updating daily metrics for ${dayKey}:`, error);
        throw error;
    }
});
//# sourceMappingURL=paymentAggregator.js.map