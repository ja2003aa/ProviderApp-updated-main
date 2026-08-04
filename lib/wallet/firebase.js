"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAdminWallet = getAdminWallet;
exports.getWalletTransactions = getWalletTransactions;
exports.createWithdrawalRequest = createWithdrawalRequest;
exports.updateWalletBalance = updateWalletBalance;
const firestore_1 = require("firebase/firestore");
const firebase_1 = require("../firebase");
const WALLET_COLLECTION = 'admin_wallet';
const TRANSACTIONS_COLLECTION = 'admin_wallet_transactions';
/**
 * Get admin wallet data
 */
async function getAdminWallet(adminId) {
    try {
        const walletRef = (0, firestore_1.doc)(firebase_1.db, WALLET_COLLECTION, adminId);
        const walletSnap = await (0, firestore_1.getDoc)(walletRef);
        if (!walletSnap.exists()) {
            // Create default wallet if it doesn't exist
            const defaultWallet = {
                adminId,
                balance: 0,
                pendingBalance: 0,
                totalEarned: 0,
                totalWithdrawn: 0,
                currency: 'SAR',
                lastUpdated: Date.now(),
                settings: {
                    minWithdrawalAmount: 100,
                    autoPayoutEnabled: false,
                },
            };
            await (0, firestore_1.setDoc)(walletRef, {
                ...defaultWallet,
                lastUpdated: (0, firestore_1.serverTimestamp)(),
            });
            return defaultWallet;
        }
        const data = walletSnap.data();
        return {
            ...data,
            lastUpdated: data.lastUpdated?.toMillis?.() || data.lastUpdated || Date.now(),
        };
    }
    catch (error) {
        console.error('Error getting admin wallet:', error);
        throw error;
    }
}
/**
 * Get wallet transactions
 */
async function getWalletTransactions(adminId, limitCount = 50) {
    try {
        const transactionsRef = (0, firestore_1.collection)(firebase_1.db, TRANSACTIONS_COLLECTION);
        const q = (0, firestore_1.query)(transactionsRef, (0, firestore_1.where)('adminId', '==', adminId), (0, firestore_1.orderBy)('createdAt', 'desc'), (0, firestore_1.limit)(limitCount));
        const snapshot = await (0, firestore_1.getDocs)(q);
        return snapshot.docs.map(doc => {
            const data = doc.data();
            return {
                id: doc.id,
                ...data,
                createdAt: data.createdAt?.toMillis?.() || data.createdAt || Date.now(),
                completedAt: data.completedAt?.toMillis?.() || data.completedAt,
            };
        });
    }
    catch (error) {
        console.error('Error getting wallet transactions:', error);
        throw error;
    }
}
/**
 * Create a withdrawal request
 */
async function createWithdrawalRequest(adminId, amount, description) {
    try {
        // Get current wallet
        const wallet = await getAdminWallet(adminId);
        if (!wallet) {
            throw new Error('Wallet not found');
        }
        // Validate withdrawal amount
        if (amount <= 0) {
            throw new Error('المبلغ يجب أن يكون أكبر من صفر');
        }
        if (amount > wallet.balance) {
            throw new Error('المبلغ المطلوب أكبر من الرصيد المتاح');
        }
        const minAmount = wallet.settings?.minWithdrawalAmount || 100;
        if (amount < minAmount) {
            throw new Error(`الحد الأدنى للسحب هو ${minAmount} ر.س`);
        }
        // Create transaction
        const transactionRef = (0, firestore_1.doc)((0, firestore_1.collection)(firebase_1.db, TRANSACTIONS_COLLECTION));
        const transaction = {
            adminId,
            type: 'withdrawal',
            amount,
            status: 'pending',
            description: description || 'طلب سحب',
            createdAt: Date.now(),
        };
        await (0, firestore_1.setDoc)(transactionRef, {
            ...transaction,
            createdAt: (0, firestore_1.serverTimestamp)(),
        });
        // Update wallet balance (subtract from balance, add to pending)
        await (0, firestore_1.updateDoc)((0, firestore_1.doc)(firebase_1.db, WALLET_COLLECTION, adminId), {
            balance: wallet.balance - amount,
            pendingBalance: (wallet.pendingBalance || 0) + amount,
            lastUpdated: (0, firestore_1.serverTimestamp)(),
        });
        return transactionRef.id;
    }
    catch (error) {
        console.error('Error creating withdrawal request:', error);
        throw error;
    }
}
/**
 * Update wallet balance (for admin use or system updates)
 */
async function updateWalletBalance(adminId, amount, type = 'add') {
    try {
        const walletRef = (0, firestore_1.doc)(firebase_1.db, WALLET_COLLECTION, adminId);
        const walletSnap = await (0, firestore_1.getDoc)(walletRef);
        if (!walletSnap.exists()) {
            throw new Error('Wallet not found');
        }
        const wallet = walletSnap.data();
        const newBalance = type === 'add'
            ? (wallet.balance || 0) + amount
            : (wallet.balance || 0) - amount;
        await (0, firestore_1.updateDoc)(walletRef, {
            balance: newBalance,
            totalEarned: type === 'add'
                ? (wallet.totalEarned || 0) + amount
                : wallet.totalEarned,
            lastUpdated: (0, firestore_1.serverTimestamp)(),
        });
    }
    catch (error) {
        console.error('Error updating wallet balance:', error);
        throw error;
    }
}
