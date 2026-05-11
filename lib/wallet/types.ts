export type WalletTransactionType = "earning" | "withdrawal" | "refund" | "adjustment";
export type WalletTransactionStatus = "pending" | "completed" | "failed" | "cancelled";

export interface WalletTransaction {
  id: string;
  adminId: string;
  type: WalletTransactionType;
  amount: number;
  status: WalletTransactionStatus;
  description: string;
  paymentId?: string; // ربط بمعاملة الدفع الأصلية
  referenceNumber?: string; // رقم مرجعي للتحويل
  createdAt: number; // timestamp
  completedAt?: number; // timestamp
  metadata?: Record<string, any>;
}

export interface AdminWallet {
  adminId: string;
  balance: number; // الرصيد الحالي المتاح
  pendingBalance: number; // المبالغ المستحقة (قبل التحويل)
  totalEarned: number; // إجمالي الأرباح منذ البداية
  totalWithdrawn: number; // إجمالي المسحوبات
  currency: string; // "SAR"
  lastUpdated: number; // timestamp
  settings?: {
    minWithdrawalAmount: number;
    autoPayoutEnabled: boolean;
    payoutSchedule?: "daily" | "weekly" | "monthly";
  };
}
