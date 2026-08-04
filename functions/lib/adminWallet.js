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
exports.onPaymentRefundForWallet = exports.onPaymentWriteForWallet = void 0;
const functions = __importStar(require("firebase-functions/v1"));
const admin = __importStar(require("firebase-admin"));
const firestore_1 = require("firebase-admin/firestore");
// Admin commission percentage (5% by default)
// You can make this configurable per admin in the wallet settings
const ADMIN_COMMISSION_PERCENT = 0.05; // 5%
/**
 * Calculate admin commission from payment and add to wallet
 */
async function processAdminEarning(adminId, paymentId, amount, description) {
    const db = admin.firestore();
    const walletRef = db.collection('admin_wallet').doc(adminId);
    const transactionsRef = db.collection('admin_wallet_transactions');
    // Calculate commission
    const commission = amount * ADMIN_COMMISSION_PERCENT;
    // Get or create wallet
    const walletSnap = await walletRef.get();
    if (!walletSnap.exists) {
        // Create default wallet
        await walletRef.set({
            adminId,
            balance: 0,
            pendingBalance: 0,
            totalEarned: 0,
            totalWithdrawn: 0,
            currency: 'SAR',
            lastUpdated: firestore_1.FieldValue.serverTimestamp(),
            settings: {
                minWithdrawalAmount: 100,
                autoPayoutEnabled: false,
            },
        });
    }
    // Update wallet balance
    await walletRef.update({
        balance: firestore_1.FieldValue.increment(commission),
        totalEarned: firestore_1.FieldValue.increment(commission),
        lastUpdated: firestore_1.FieldValue.serverTimestamp(),
    });
    // Create transaction record
    await transactionsRef.add({
        adminId,
        type: 'earning',
        amount: commission,
        status: 'completed',
        description,
        paymentId,
        createdAt: firestore_1.FieldValue.serverTimestamp(),
        completedAt: firestore_1.FieldValue.serverTimestamp(),
    });
    console.log(`Added ${commission} SAR to admin ${adminId} wallet from payment ${paymentId}`);
}
/**
 * Cloud Function: Process admin earnings when payment is captured
 *
 * This function listens to payment writes and automatically calculates
 * and adds admin commission to the wallet when a payment is captured.
 *
 * Note: You need to configure the adminId in the payment document or
 * use a default admin ID. Adjust the logic based on your payment structure.
 */
exports.onPaymentWriteForWallet = functions.firestore
    .document('payments/{paymentId}')
    .onWrite(async (change, context) => {
    const before = change.before.exists ? change.before.data() : null;
    const after = change.after.exists ? change.after.data() : null;
    // Skip if payment was deleted
    if (!after)
        return;
    const paymentId = context.params.paymentId;
    const status = after.status;
    const amount = after.amount || 0;
    const createdAt = after.createdAt;
    // Only process captured payments
    if (status !== 'captured')
        return;
    // Skip if already processed (check walletProcessed flag)
    if (after.walletProcessed === true) {
        console.log(`Payment ${paymentId} already processed for wallet`);
        return;
    }
    // Validate payment data
    if (!createdAt || typeof amount !== 'number' || amount <= 0) {
        console.log(`Skipping payment ${paymentId}: invalid data`);
        return;
    }
    try {
        // Get admin ID from payment or use default
        // Adjust this logic based on your payment structure
        const adminId = after.adminId || 'default-admin-id'; // TODO: Replace with actual admin ID logic
        // Check if this is a new payment or status changed to captured
        const wasCaptured = before?.status === 'captured';
        const isNewCapture = !wasCaptured && status === 'captured';
        if (isNewCapture) {
            // Process admin earning
            await processAdminEarning(adminId, paymentId, amount, `عمولة من معاملة ${paymentId}`);
            // Mark payment as processed
            await change.after.ref.update({
                walletProcessed: true,
            });
        }
        else if (wasCaptured && before.amount !== amount) {
            // Amount changed - adjust commission
            const oldCommission = (before.amount || 0) * ADMIN_COMMISSION_PERCENT;
            const newCommission = amount * ADMIN_COMMISSION_PERCENT;
            const difference = newCommission - oldCommission;
            if (difference !== 0) {
                const db = admin.firestore();
                const walletRef = db.collection('admin_wallet').doc(adminId);
                await walletRef.update({
                    balance: firestore_1.FieldValue.increment(difference),
                    totalEarned: firestore_1.FieldValue.increment(difference),
                    lastUpdated: firestore_1.FieldValue.serverTimestamp(),
                });
                // Create adjustment transaction
                await db.collection('admin_wallet_transactions').add({
                    adminId,
                    type: 'adjustment',
                    amount: difference,
                    status: 'completed',
                    description: `تعديل عمولة من معاملة ${paymentId}`,
                    paymentId,
                    createdAt: firestore_1.FieldValue.serverTimestamp(),
                    completedAt: firestore_1.FieldValue.serverTimestamp(),
                });
            }
        }
    }
    catch (error) {
        console.error(`Error processing wallet for payment ${paymentId}:`, error);
        // Don't throw - we don't want to fail the payment write
    }
});
/**
 * Cloud Function: Handle refunds - subtract commission from wallet
 */
exports.onPaymentRefundForWallet = functions.firestore
    .document('payments/{paymentId}')
    .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();
    // Only process if status changed to refunded
    if (before.status !== 'refunded' && after.status === 'refunded') {
        const paymentId = context.params.paymentId;
        const amount = after.amount || 0;
        if (amount <= 0)
            return;
        try {
            const adminId = after.adminId || 'default-admin-id'; // TODO: Replace with actual admin ID logic
            const commission = amount * ADMIN_COMMISSION_PERCENT;
            const db = admin.firestore();
            const walletRef = db.collection('admin_wallet').doc(adminId);
            // Subtract commission from wallet
            await walletRef.update({
                balance: firestore_1.FieldValue.increment(-commission),
                totalEarned: firestore_1.FieldValue.increment(-commission),
                lastUpdated: firestore_1.FieldValue.serverTimestamp(),
            });
            // Create refund transaction
            await db.collection('admin_wallet_transactions').add({
                adminId,
                type: 'refund',
                amount: -commission,
                status: 'completed',
                description: `استرجاع عمولة من معاملة ${paymentId}`,
                paymentId,
                createdAt: firestore_1.FieldValue.serverTimestamp(),
                completedAt: firestore_1.FieldValue.serverTimestamp(),
            });
            console.log(`Refunded ${commission} SAR from admin ${adminId} wallet for payment ${paymentId}`);
        }
        catch (error) {
            console.error(`Error processing refund for payment ${paymentId}:`, error);
        }
    }
});
//# sourceMappingURL=adminWallet.js.map