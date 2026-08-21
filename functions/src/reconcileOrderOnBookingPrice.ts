/**
 * Previously rebuilt orders/{id} when a booking final price changed.
 * Canonical writer is my-app `syncFinalPriceToOrder` (codebase "default").
 * Kept as a no-op so a provider functions deploy removes the old race.
 */
import * as functions from 'firebase-functions/v1';

export const reconcileOrderOnBookingPrice = functions.firestore
  .document('bookings/{bookingId}')
  .onWrite(async () => {
    functions.logger.info(
      '[reconcileOrderOnBookingPrice] no-op — order rollup is handled by my-app syncFinalPriceToOrder'
    );
  });
