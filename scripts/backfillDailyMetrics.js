"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.backfillDailyMetrics = backfillDailyMetrics;
exports.verifyBackfill = verifyBackfill;
const firestore_1 = require("firebase/firestore");
const firebase_1 = require("../lib/firebase");
const luxon_1 = require("luxon");
// Helper: Convert timestamp to Riyadh day key (YYYY-MM-DD)
function getDayKey(ms) {
    return luxon_1.DateTime.fromMillis(ms, { zone: 'Asia/Riyadh' }).toFormat('yyyy-MM-dd');
}
// Backfill daily metrics from existing payments
async function backfillDailyMetrics() {
    console.log('Starting daily metrics backfill...');
    try {
        // Get all payments
        const paymentsQuery = (0, firestore_1.query)((0, firestore_1.collection)(firebase_1.db, 'payments'));
        const paymentsSnapshot = await (0, firestore_1.getDocs)(paymentsQuery);
        const dailyMetrics = {};
        // Process each payment
        paymentsSnapshot.forEach((doc) => {
            const payment = doc.data();
            const { status, amount, createdAt } = payment;
            if (!createdAt || typeof amount !== 'number') {
                console.log(`Skipping payment ${doc.id}: invalid createdAt or amount`);
                return;
            }
            const dayKey = getDayKey(createdAt);
            // Initialize day if not exists
            if (!dailyMetrics[dayKey]) {
                dailyMetrics[dayKey] = { revenueCaptured: 0, refunds: 0 };
            }
            // Add to appropriate metric
            if (status === 'captured') {
                dailyMetrics[dayKey].revenueCaptured += amount;
            }
            else if (status === 'refunded') {
                dailyMetrics[dayKey].refunds += amount;
            }
        });
        // Write daily metrics to Firestore
        const writePromises = Object.entries(dailyMetrics).map(([dayKey, metrics]) => {
            const docRef = (0, firestore_1.doc)(firebase_1.db, 'daily_metrics', dayKey);
            return (0, firestore_1.setDoc)(docRef, metrics, { merge: true });
        });
        await Promise.all(writePromises);
        console.log(`Backfill completed! Processed ${paymentsSnapshot.size} payments into ${Object.keys(dailyMetrics).length} daily metrics.`);
        // Log sample data for verification
        const sampleDays = Object.keys(dailyMetrics).slice(0, 3);
        sampleDays.forEach(dayKey => {
            console.log(`${dayKey}:`, dailyMetrics[dayKey]);
        });
    }
    catch (error) {
        console.error('Backfill failed:', error);
        throw error;
    }
}
// Test function to verify backfill
async function verifyBackfill() {
    console.log('Verifying backfill...');
    try {
        // Get a sample of daily metrics
        const dailyMetricsQuery = (0, firestore_1.query)((0, firestore_1.collection)(firebase_1.db, 'daily_metrics'));
        const dailyMetricsSnapshot = await (0, firestore_1.getDocs)(dailyMetricsQuery);
        console.log(`Found ${dailyMetricsSnapshot.size} daily metrics documents:`);
        dailyMetricsSnapshot.forEach((doc) => {
            const data = doc.data();
            console.log(`${doc.id}:`, data);
        });
    }
    catch (error) {
        console.error('Verification failed:', error);
        throw error;
    }
}
// Run backfill if this script is executed directly
if (require.main === module) {
    backfillDailyMetrics()
        .then(() => verifyBackfill())
        .then(() => {
        console.log('Backfill and verification completed successfully!');
        process.exit(0);
    })
        .catch((error) => {
        console.error('Script failed:', error);
        process.exit(1);
    });
}
