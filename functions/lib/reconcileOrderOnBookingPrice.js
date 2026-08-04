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
exports.reconcileOrderOnBookingPrice = void 0;
/**
 * When a booking final price changes, atomically rebuild the parent order from
 * ALL linked bookings (group-order safe).
 */
const functions = __importStar(require("firebase-functions/v1"));
const admin = __importStar(require("firebase-admin"));
const orderReconcileLogic_1 = require("./orderReconcileLogic");
function priceFieldsChanged(before, after) {
    return (before.finalPrice !== after.finalPrice ||
        before.finalPriceStatus !== after.finalPriceStatus ||
        before.baseUnitPriceSnapshot !== after.baseUnitPriceSnapshot);
}
async function reconcileOrderAdmin(orderId) {
    const db = admin.firestore();
    const orderRef = db.collection('orders').doc(orderId);
    await db.runTransaction(async (tx) => {
        const orderSnap = await tx.get(orderRef);
        if (!orderSnap.exists) {
            functions.logger.warn('[reconcileOrderOnBookingPrice] order not found', { orderId });
            return;
        }
        const o = orderSnap.data();
        const bookingIds = (0, orderReconcileLogic_1.collectBookingIdsForOrder)(o);
        if (bookingIds.length === 0) {
            functions.logger.warn('[reconcileOrderOnBookingPrice] no bookingIds', { orderId });
            return;
        }
        const items0 = Array.isArray(o.items)
            ? o.items.map((it) => ({ ...it }))
            : [];
        const bookingsById = new Map();
        for (const bId of bookingIds) {
            const bSnap = await tx.get(db.collection('bookings').doc(bId));
            if (bSnap.exists) {
                bookingsById.set(bId, { id: bId, ...bSnap.data() });
            }
        }
        const items = (0, orderReconcileLogic_1.reconcileOrderItemsFromBookings)(items0, o, bookingsById);
        const rollup = (0, orderReconcileLogic_1.buildOrderRollupFields)(items, o);
        tx.update(orderRef, {
            ...rollup,
            finalPrice: admin.firestore.FieldValue.delete(),
            finalPriceStatus: admin.firestore.FieldValue.delete(),
            finalPriceUpdatedAt: admin.firestore.FieldValue.delete(),
            finalPriceUpdatedBy: admin.firestore.FieldValue.delete(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        functions.logger.info('[reconcileOrderOnBookingPrice] reconciled', {
            orderId,
            bookingIds,
            grandTotal: rollup.grandTotal,
            amountOutstanding: rollup.amountOutstanding,
        });
    });
}
exports.reconcileOrderOnBookingPrice = functions.firestore
    .document('bookings/{bookingId}')
    .onWrite(async (change) => {
    if (!change.after.exists)
        return;
    const after = change.after.data();
    const before = change.before.exists
        ? change.before.data()
        : null;
    if (before && !priceFieldsChanged(before, after))
        return;
    const orderId = typeof after.orderId === 'string' ? after.orderId.trim() : '';
    if (!orderId)
        return;
    const status = String(after.finalPriceStatus ?? '').trim();
    const hasFinal = after.finalPrice != null ||
        status === 'final_price_done_by_admin' ||
        status === 'price_updated' ||
        status === 'finalized';
    if (!hasFinal)
        return;
    await reconcileOrderAdmin(orderId);
});
//# sourceMappingURL=reconcileOrderOnBookingPrice.js.map