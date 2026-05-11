import * as functions from 'firebase-functions/v1';
import * as admin from 'firebase-admin';
import { DateTime } from 'luxon';
import { FieldValue } from 'firebase-admin/firestore';

// Helper: Convert timestamp to Riyadh day key (YYYY-MM-DD)
function getDayKey(ms: number): string {
  return DateTime.fromMillis(ms, { zone: 'Asia/Riyadh' }).toFormat('yyyy-MM-dd');
}

// Get the daily metrics document reference
function getDailyMetricsDoc(dayKey: string) {
  return admin.firestore().collection('daily_metrics').doc(dayKey);
}

export const onPaymentWrite = functions.firestore
  .document('payments/{paymentId}')
  .onWrite(async (change: functions.Change<functions.firestore.DocumentSnapshot>, context: functions.EventContext) => {
    const before = change.before.exists ? change.before.data() : null;
    const after = change.after.exists ? change.after.data() : null;
    
    // If document was deleted, we don't need to update aggregates
    if (!after) return;
    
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
            revenueCaptured: FieldValue.increment(-(before.amount || 0))
          });
        } else if (before.status === 'refunded') {
          await dailyDoc.update({
            refunds: FieldValue.increment(-(before.amount || 0))
          });
        }
        
        // Add the new status
        if (status === 'captured') {
          await dailyDoc.update({
            revenueCaptured: FieldValue.increment(amount)
          });
        } else if (status === 'refunded') {
          await dailyDoc.update({
            refunds: FieldValue.increment(amount)
          });
        }
      } else if (!before) {
        // New document - just add based on current status
        if (status === 'captured') {
          await dailyDoc.update({
            revenueCaptured: FieldValue.increment(amount)
          });
        } else if (status === 'refunded') {
          await dailyDoc.update({
            refunds: FieldValue.increment(amount)
          });
        }
      } else if (before.status === status && before.amount !== amount) {
        // Amount changed but status same - increment by difference
        const difference = amount - (before.amount || 0);
        if (status === 'captured') {
          await dailyDoc.update({
            revenueCaptured: FieldValue.increment(difference)
          });
        } else if (status === 'refunded') {
          await dailyDoc.update({
            refunds: FieldValue.increment(difference)
          });
        }
      }
      
      console.log(`Updated daily metrics for ${dayKey}, payment ${paymentId}`);
    } catch (error) {
      console.error(`Error updating daily metrics for ${dayKey}:`, error);
      throw error;
    }
  }); 