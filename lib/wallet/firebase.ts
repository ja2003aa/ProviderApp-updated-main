import { 
  doc, 
  getDoc, 
  setDoc, 
  collection, 
  query, 
  where, 
  orderBy, 
  limit, 
  getDocs,
  updateDoc,
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';
import { db } from '../firebase';
import { formatSar } from '../currency/sar';
import type { AdminWallet, WalletTransaction } from './types';

const WALLET_COLLECTION = 'admin_wallet';
const TRANSACTIONS_COLLECTION = 'admin_wallet_transactions';

/**
 * Get admin wallet data
 */
export async function getAdminWallet(adminId: string): Promise<AdminWallet | null> {
  try {
    const walletRef = doc(db, WALLET_COLLECTION, adminId);
    const walletSnap = await getDoc(walletRef);
    
    if (!walletSnap.exists()) {
      // Create default wallet if it doesn't exist
      const defaultWallet: AdminWallet = {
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
      await setDoc(walletRef, {
        ...defaultWallet,
        lastUpdated: serverTimestamp(),
      });
      return defaultWallet;
    }
    
    const data = walletSnap.data();
    return {
      ...data,
      lastUpdated: data.lastUpdated?.toMillis?.() || data.lastUpdated || Date.now(),
    } as AdminWallet;
  } catch (error) {
    console.error('Error getting admin wallet:', error);
    throw error;
  }
}

/**
 * Get wallet transactions
 */
export async function getWalletTransactions(
  adminId: string,
  limitCount: number = 50
): Promise<WalletTransaction[]> {
  try {
    const transactionsRef = collection(db, TRANSACTIONS_COLLECTION);
    const q = query(
      transactionsRef,
      where('adminId', '==', adminId),
      orderBy('createdAt', 'desc'),
      limit(limitCount)
    );
    
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.toMillis?.() || data.createdAt || Date.now(),
        completedAt: data.completedAt?.toMillis?.() || data.completedAt,
      } as WalletTransaction;
    });
  } catch (error) {
    console.error('Error getting wallet transactions:', error);
    throw error;
  }
}

/**
 * Create a withdrawal request
 */
export async function createWithdrawalRequest(
  adminId: string,
  amount: number,
  description?: string
): Promise<string> {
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
      throw new Error(`الحد الأدنى للسحب هو ${formatSar(minAmount)}`);
    }
    
    // Create transaction
    const transactionRef = doc(collection(db, TRANSACTIONS_COLLECTION));
    const transaction: Omit<WalletTransaction, 'id'> = {
      adminId,
      type: 'withdrawal',
      amount,
      status: 'pending',
      description: description || 'طلب سحب',
      createdAt: Date.now(),
    };
    
    await setDoc(transactionRef, {
      ...transaction,
      createdAt: serverTimestamp(),
    });
    
    // Update wallet balance (subtract from balance, add to pending)
    await updateDoc(doc(db, WALLET_COLLECTION, adminId), {
      balance: wallet.balance - amount,
      pendingBalance: (wallet.pendingBalance || 0) + amount,
      lastUpdated: serverTimestamp(),
    });
    
    return transactionRef.id;
  } catch (error) {
    console.error('Error creating withdrawal request:', error);
    throw error;
  }
}

/**
 * Update wallet balance (for admin use or system updates)
 */
export async function updateWalletBalance(
  adminId: string,
  amount: number,
  type: 'add' | 'subtract' = 'add'
): Promise<void> {
  try {
    const walletRef = doc(db, WALLET_COLLECTION, adminId);
    const walletSnap = await getDoc(walletRef);
    
    if (!walletSnap.exists()) {
      throw new Error('Wallet not found');
    }
    
    const wallet = walletSnap.data() as AdminWallet;
    const newBalance = type === 'add' 
      ? (wallet.balance || 0) + amount 
      : (wallet.balance || 0) - amount;
    
    await updateDoc(walletRef, {
      balance: newBalance,
      totalEarned: type === 'add' 
        ? (wallet.totalEarned || 0) + amount 
        : wallet.totalEarned,
      lastUpdated: serverTimestamp(),
    });
  } catch (error) {
    console.error('Error updating wallet balance:', error);
    throw error;
  }
}
