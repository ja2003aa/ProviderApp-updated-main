import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Modal,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAuth } from '../../../context/AuthContext';
import { usePermissions } from '../../../hooks/usePermissions';
import { AppHeader } from '../../../components/ui';
import { getAdminWallet, getWalletTransactions, createWithdrawalRequest } from '../../../lib/wallet/firebase';
import type { AdminWallet, WalletTransaction } from '../../../lib/wallet/types';

export default function WalletPage() {
  const { user } = useAuth();
  const { isAdmin } = usePermissions();
  const [wallet, setWallet] = useState<AdminWallet | null>(null);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawModalVisible, setWithdrawModalVisible] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');

  // Redirect if not admin
  useEffect(() => {
    if (!isAdmin) {
      Alert.alert('غير مصرح', 'هذه الصفحة متاحة فقط للآدمن');
      // You can redirect here if needed
    }
  }, [isAdmin]);

  const loadWalletData = async () => {
    if (!user?.id) return;
    
    try {
      setLoading(true);
      const [walletData, transactionsData] = await Promise.all([
        getAdminWallet(user.id),
        getWalletTransactions(user.id, 30),
      ]);
      
      setWallet(walletData);
      setTransactions(transactionsData);
    } catch (error: any) {
      console.error('Error loading wallet data:', error);
      Alert.alert('خطأ', 'فشل تحميل بيانات المحفظة');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (isAdmin && user?.id) {
      loadWalletData();
    }
  }, [isAdmin, user?.id]);

  const onRefresh = () => {
    setRefreshing(true);
    loadWalletData();
  };

  const handleWithdraw = () => {
    if (!wallet) return;
    setWithdrawAmount('');
    setWithdrawModalVisible(true);
  };

  const confirmWithdraw = async () => {
    if (!wallet || !user?.id) return;
    
    if (!withdrawAmount) {
      Alert.alert('خطأ', 'يرجى إدخال المبلغ');
      return;
    }
    
    const numAmount = parseFloat(withdrawAmount);
    if (isNaN(numAmount) || numAmount <= 0) {
      Alert.alert('خطأ', 'يرجى إدخال مبلغ صحيح');
      return;
    }
    
    try {
      setWithdrawing(true);
      await createWithdrawalRequest(user.id, numAmount, 'طلب سحب من المحفظة');
      Alert.alert('نجح', 'تم إرسال طلب السحب بنجاح');
      setWithdrawModalVisible(false);
      setWithdrawAmount('');
      await loadWalletData();
    } catch (error: any) {
      Alert.alert('خطأ', error.message || 'فشل في إرسال طلب السحب');
    } finally {
      setWithdrawing(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('ar-SA', {
      style: 'currency',
      currency: 'SAR',
      minimumFractionDigits: 2,
    }).format(amount);
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString('ar-SA', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getTransactionIcon = (type: WalletTransaction['type']) => {
    switch (type) {
      case 'earning':
        return 'arrow-down-circle';
      case 'withdrawal':
        return 'arrow-up-circle';
      case 'refund':
        return 'refresh-circle';
      case 'adjustment':
        return 'settings';
      default:
        return 'ellipse';
    }
  };

  const getTransactionColor = (type: WalletTransaction['type']) => {
    switch (type) {
      case 'earning':
        return '#4CAF50';
      case 'withdrawal':
        return '#FF9800';
      case 'refund':
        return '#2196F3';
      case 'adjustment':
        return '#9E9E9E';
      default:
        return '#666';
    }
  };

  const getStatusText = (status: WalletTransaction['status']) => {
    switch (status) {
      case 'pending':
        return 'قيد الانتظار';
      case 'completed':
        return 'مكتمل';
      case 'failed':
        return 'فشل';
      case 'cancelled':
        return 'ملغي';
      default:
        return status;
    }
  };

  const getTypeText = (type: WalletTransaction['type']) => {
    switch (type) {
      case 'earning':
        return 'ربح';
      case 'withdrawal':
        return 'سحب';
      case 'refund':
        return 'استرجاع';
      case 'adjustment':
        return 'تعديل';
      default:
        return type;
    }
  };

  if (!isAdmin) {
    return (
      <SafeAreaView style={styles.container}>
        <AppHeader />
        <View style={styles.errorContainer}>
          <Ionicons name="lock-closed" size={48} color="#999" />
          <Text style={styles.errorText}>هذه الصفحة متاحة فقط للآدمن</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <AppHeader />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#9884b4" />
          <Text style={styles.loadingText}>جاري تحميل بيانات المحفظة...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader />
      <ScrollView
        style={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color="#333" />
            </TouchableOpacity>
            <View style={styles.headerTitleContainer}>
              <Ionicons name="wallet" size={24} color="#9884b4" />
              <Text style={styles.title}>المحفظة</Text>
            </View>
          </View>
        </View>

        {/* Balance Cards */}
        <View style={styles.balanceSection}>
          <View style={styles.balanceCard}>
            <Text style={styles.balanceLabel}>الرصيد المتاح</Text>
            <Text style={styles.balanceAmount}>
              {wallet ? formatCurrency(wallet.balance) : '0.00 ر.س'}
            </Text>
          </View>

          {wallet && wallet.pendingBalance > 0 && (
            <View style={[styles.balanceCard, styles.pendingCard]}>
              <Text style={styles.balanceLabel}>المبالغ المستحقة</Text>
              <Text style={[styles.balanceAmount, styles.pendingAmount]}>
                {formatCurrency(wallet.pendingBalance)}
              </Text>
            </View>
          )}

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>إجمالي الأرباح</Text>
              <Text style={styles.statValue}>
                {wallet ? formatCurrency(wallet.totalEarned) : '0.00 ر.س'}
              </Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>إجمالي المسحوبات</Text>
              <Text style={styles.statValue}>
                {wallet ? formatCurrency(wallet.totalWithdrawn) : '0.00 ر.س'}
              </Text>
            </View>
          </View>
        </View>

        {/* Withdraw Button */}
        {wallet && wallet.balance >= (wallet.settings?.minWithdrawalAmount || 100) && (
          <TouchableOpacity
            style={[styles.withdrawButton, withdrawing && styles.withdrawButtonDisabled]}
            onPress={handleWithdraw}
            disabled={withdrawing}
          >
            {withdrawing ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="arrow-up-circle-outline" size={20} color="#fff" />
                <Text style={styles.withdrawButtonText}>طلب سحب</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {/* Transactions Section */}
        <View style={styles.transactionsSection}>
          <Text style={styles.sectionTitle}>سجل المعاملات</Text>
          
          {transactions.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="receipt-outline" size={48} color="#ccc" />
              <Text style={styles.emptyText}>لا توجد معاملات بعد</Text>
            </View>
          ) : (
            transactions.map((transaction) => (
              <View key={transaction.id} style={styles.transactionItem}>
                <View style={styles.transactionHeader}>
                  <View style={styles.transactionIconContainer}>
                    <Ionicons
                      name={getTransactionIcon(transaction.type) as any}
                      size={24}
                      color={getTransactionColor(transaction.type)}
                    />
                  </View>
                  <View style={styles.transactionInfo}>
                    <Text style={styles.transactionType}>{getTypeText(transaction.type)}</Text>
                    <Text style={styles.transactionDate}>{formatDate(transaction.createdAt)}</Text>
                  </View>
                  <View style={styles.transactionAmountContainer}>
                    <Text
                      style={[
                        styles.transactionAmount,
                        {
                          color:
                            transaction.type === 'earning'
                              ? '#4CAF50'
                              : transaction.type === 'withdrawal'
                              ? '#FF9800'
                              : '#666',
                        },
                      ]}
                    >
                      {transaction.type === 'earning' ? '+' : '-'}
                      {formatCurrency(Math.abs(transaction.amount))}
                    </Text>
                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor:
                            transaction.status === 'completed'
                              ? '#4CAF50'
                              : transaction.status === 'pending'
                              ? '#FF9800'
                              : transaction.status === 'failed'
                              ? '#F44336'
                              : '#9E9E9E',
                        },
                      ]}
                    >
                      <Text style={styles.statusText}>{getStatusText(transaction.status)}</Text>
                    </View>
                  </View>
                </View>
                {transaction.description && (
                  <Text style={styles.transactionDescription}>{transaction.description}</Text>
                )}
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* Withdraw Modal */}
      <Modal
        visible={withdrawModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setWithdrawModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>طلب سحب</Text>
              <TouchableOpacity onPress={() => setWithdrawModalVisible(false)}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            
            <View style={styles.modalBody}>
              <Text style={styles.modalInfo}>
                الرصيد المتاح: {wallet ? formatCurrency(wallet.balance) : '0.00 ر.س'}
              </Text>
              <Text style={styles.modalInfo}>
                الحد الأدنى: {wallet ? formatCurrency(wallet.settings?.minWithdrawalAmount || 100) : '100.00 ر.س'}
              </Text>
              
              <Text style={styles.modalLabel}>المبلغ المطلوب (ر.س)</Text>
              <TextInput
                style={styles.modalInput}
                value={withdrawAmount}
                onChangeText={setWithdrawAmount}
                placeholder="0.00"
                keyboardType="numeric"
                placeholderTextColor="#999"
              />
              
              <View style={styles.modalButtons}>
                <TouchableOpacity
                  style={[styles.modalButton, styles.modalButtonCancel]}
                  onPress={() => setWithdrawModalVisible(false)}
                >
                  <Text style={styles.modalButtonCancelText}>إلغاء</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalButton, styles.modalButtonConfirm]}
                  onPress={confirmWithdraw}
                  disabled={withdrawing}
                >
                  {withdrawing ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.modalButtonConfirmText}>تأكيد</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  content: {
    flex: 1,
  },
  header: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    padding: 8,
    marginRight: 8,
  },
  headerTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#333',
    marginRight: 8,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  errorText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  balanceSection: {
    padding: 20,
  },
  balanceCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 2,
  },
  pendingCard: {
    backgroundColor: '#FFF9E6',
    borderWidth: 1,
    borderColor: '#FFE082',
  },
  balanceLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
    textAlign: 'right',
  },
  balanceAmount: {
    fontSize: 32,
    fontWeight: '700',
    color: '#9884b4',
    textAlign: 'right',
  },
  pendingAmount: {
    color: '#FF9800',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  statItem: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 6,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 4,
    elevation: 1,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
    textAlign: 'right',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    textAlign: 'right',
  },
  withdrawButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#9884b4',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 20,
    marginBottom: 20,
  },
  withdrawButtonDisabled: {
    opacity: 0.6,
  },
  withdrawButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginRight: 8,
  },
  transactionsSection: {
    padding: 20,
    paddingTop: 0,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
    textAlign: 'right',
  },
  emptyState: {
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    marginTop: 16,
    fontSize: 16,
    color: '#999',
    textAlign: 'center',
  },
  transactionItem: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 4,
    elevation: 1,
  },
  transactionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  transactionIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 12,
  },
  transactionInfo: {
    flex: 1,
  },
  transactionType: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    textAlign: 'right',
  },
  transactionDate: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
    textAlign: 'right',
  },
  transactionAmountContainer: {
    alignItems: 'flex-end',
  },
  transactionAmount: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 10,
    color: '#fff',
    fontWeight: '600',
  },
  transactionDescription: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
    textAlign: 'right',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 20,
    width: '85%',
    maxWidth: 400,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
  },
  modalBody: {
    padding: 20,
  },
  modalInfo: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
    textAlign: 'right',
  },
  modalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'right',
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    textAlign: 'right',
    backgroundColor: '#f9f9f9',
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 24,
    gap: 12,
  },
  modalButton: {
    flex: 1,
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalButtonCancel: {
    backgroundColor: '#f5f5f5',
  },
  modalButtonConfirm: {
    backgroundColor: '#9884b4',
  },
  modalButtonCancelText: {
    color: '#666',
    fontSize: 16,
    fontWeight: '600',
  },
  modalButtonConfirmText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
