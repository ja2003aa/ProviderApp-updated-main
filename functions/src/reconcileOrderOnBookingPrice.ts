/**
 * When a booking final price changes, atomically rebuild the parent order from
 * ALL linked bookings (group-order safe).
 */
import * as functions from 'firebase-functions/v1';
import * as admin from 'firebase-admin';
import {
  buildOrderRollupFields,
  collectBookingIdsForOrder,
  reconcileOrderItemsFromBookings,
} from './orderReconcileLogic';

function priceFieldsChanged(
  before: Record<string, unknown>,
  after: Record<string, unknown>
): boolean {
  return (
    before.finalPrice !== after.finalPrice ||
    before.finalPriceStatus !== after.finalPriceStatus ||
    before.baseUnitPriceSnapshot !== after.baseUnitPriceSnapshot
  );
}

async function reconcileOrderAdmin(orderId: string): Promise<void> {
  const db = admin.firestore();
  const orderRef = db.collection('orders').doc(orderId);

  await db.runTransaction(async (tx) => {
    const orderSnap = await tx.get(orderRef);
    if (!orderSnap.exists) {
      functions.logger.warn('[reconcileOrderOnBookingPrice] order not found', { orderId });
      return;
    }

    const o = orderSnap.data() as Record<string, unknown>;
    const bookingIds = collectBookingIdsForOrder(o);
    if (bookingIds.length === 0) {
      functions.logger.warn('[reconcileOrderOnBookingPrice] no bookingIds', { orderId });
      return;
    }

    const items0 = Array.isArray(o.items)
      ? (o.items as Record<string, unknown>[]).map((it) => ({ ...it }))
      : [];

    const bookingsById = new Map<string, Record<string, unknown>>();
    for (const bId of bookingIds) {
      const bSnap = await tx.get(db.collection('bookings').doc(bId));
      if (bSnap.exists) {
        bookingsById.set(bId, { id: bId, ...bSnap.data() });
      }
    }

    const items = reconcileOrderItemsFromBookings(items0, o, bookingsById);
    const rollup = buildOrderRollupFields(items, o);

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

export const reconcileOrderOnBookingPrice = functions.firestore
  .document('bookings/{bookingId}')
  .onWrite(async (change) => {
    if (!change.after.exists) return;

    const after = change.after.data() as Record<string, unknown>;
    const before = change.before.exists
      ? (change.before.data() as Record<string, unknown>)
      : null;

    if (before && !priceFieldsChanged(before, after)) return;

    const orderId = typeof after.orderId === 'string' ? after.orderId.trim() : '';
    if (!orderId) return;

    const status = String(after.finalPriceStatus ?? '').trim();
    const hasFinal =
      after.finalPrice != null ||
      status === 'final_price_done_by_admin' ||
      status === 'price_updated' ||
      status === 'finalized';

    if (!hasFinal) return;

    await reconcileOrderAdmin(orderId);
  });
