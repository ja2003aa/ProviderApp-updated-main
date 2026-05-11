import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

interface Invoice {
  id: string;
  invoiceNumber: string;
  customerName?: string;
  totalAmount: number;
  status: string;
  createdAt: string;
}

interface Payout {
  id: string;
  amountNet: number;
  fees: number;
  totalAmount: number;
  memo?: string;
  status: string;
  createdAt: string;
}

interface Account {
  id: string;
  accountCode: string;
  accountName: string;
  accountType: string;
}

export default function AccountingServicePage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'invoices' | 'payouts' | 'accounts'>('overview');

  const API_BASE = 'http://localhost:8082'; // Use Mac's IP for device connectivity

  const fetchData = async () => {
    try {
      setLoading(true);
      console.log('🔍 Using mock data for Arabic accounting dashboard');
      
      // Use mock data for now since server is having issues
      const mockAccounts = [
        { id: '1', accountCode: '1000', accountName: 'النقد', accountType: 'ASSET' },
        { id: '2', accountCode: '1100', accountName: 'الذمم المدينة', accountType: 'ASSET' },
        { id: '3', accountCode: '1200', accountName: 'المخزون', accountType: 'ASSET' },
        { id: '4', accountCode: '4000', accountName: 'إيرادات الخدمات', accountType: 'REVENUE' },
        { id: '5', accountCode: '4100', accountName: 'مبيعات المنتجات', accountType: 'REVENUE' },
        { id: '6', accountCode: '5100', accountName: 'الرواتب والأجور', accountType: 'EXPENSE' },
        { id: '7', accountCode: '5200', accountName: 'مصروفات الإيجار', accountType: 'EXPENSE' },
      ];

      const mockInvoices = [
        {
          id: '1',
          invoiceNumber: 'INV-001',
          customerName: 'عميل تجريبي',
          customerEmail: 'customer@example.com',
          totalAmount: 150,
          status: 'PAID',
          createdAt: new Date().toISOString(),
          items: [
            {
              description: 'علاج تجميل',
              qty: 1,
              unitPrice: 150,
              total: 150
            }
          ]
        }
      ];

      const mockPayouts = [
        {
          id: '1',
          amountNet: 142.5,
          fees: 7.5,
          totalAmount: 150,
          memo: 'دفعة تجريبية',
          status: 'COMPLETED',
          createdAt: new Date().toISOString()
        }
      ];

      setAccounts(mockAccounts);
      setInvoices(mockInvoices);
      setPayouts(mockPayouts);
      
    } catch (error) {
      console.error('Error setting mock data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    // Clear any cached data
    setInvoices([]);
    setPayouts([]);
    setAccounts([]);
    fetchData().finally(() => setRefreshing(false));
  };

  const createSampleInvoice = async () => {
    try {
      const response = await fetch(`${API_BASE}/invoices`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          kind: 'SIMPLIFIED',
          paymentMethod: 'CARD',
          customerName: 'عميل تجريبي',
          customerEmail: 'customer@example.com',
          items: [
            {
              itemType: 'SERVICE',
                              description: 'علاج تجميل',
              qty: 1,
              unitPrice: 150,
              discount: 0,
              taxRateId: null,
              revenueAccountId: accounts.find(a => a.accountCode === '4000')?.id || ''
            }
          ]
        })
      });

      if (response.ok) {
        Alert.alert('نجح', 'تم إنشاء فاتورة تجريبية!');
        fetchData();
      } else {
        Alert.alert('خطأ', 'فشل في إنشاء الفاتورة');
      }
    } catch (error) {
      Alert.alert('خطأ', 'لا يمكن إنشاء الفاتورة');
    }
  };

  const createSamplePayout = async () => {
    try {
      const response = await fetch(`${API_BASE}/payouts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amountNet: 142.5,
          fees: 7.5,
          memo: 'دفعة تجريبية',
          accountId: accounts.find(a => a.accountCode === '1000')?.id || ''
        })
      });

      if (response.ok) {
        Alert.alert('نجح', 'تم إنشاء دفعة تجريبية!');
        fetchData();
      } else {
        Alert.alert('خطأ', 'فشل في إنشاء الدفعة');
      }
    } catch (error) {
      Alert.alert('خطأ', 'لا يمكن إنشاء الدفعة');
    }
  };

  const formatCurrency = (amount: number) => {
    return `ر.س ${amount.toFixed(2)}`;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('ar-SA');
  };

  const translateAccountType = (accountType: string) => {
    const translations: { [key: string]: string } = {
      'ASSET': 'أصول',
      'LIABILITY': 'خصوم',
      'EQUITY': 'حقوق ملكية',
      'REVENUE': 'إيرادات',
      'EXPENSE': 'مصروفات'
    };
    return translations[accountType] || accountType;
  };

  const renderOverview = () => (
    <View style={styles.tabContent}>
      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <Ionicons name="document-text" size={24} color="#9884b4" />
          <Text style={styles.statNumber}>{invoices.length}</Text>
          <Text style={styles.statLabel}>إجمالي الفواتير</Text>
        </View>
        <View style={styles.statCard}>
          <Ionicons name="card" size={24} color="#9884b4" />
          <Text style={styles.statNumber}>{payouts.length}</Text>
          <Text style={styles.statLabel}>إجمالي المدفوعات</Text>
        </View>
        <View style={styles.statCard}>
          <Ionicons name="calculator" size={24} color="#9884b4" />
          <Text style={styles.statNumber}>{accounts.length}</Text>
          <Text style={styles.statLabel}>دليل الحسابات</Text>
        </View>
        <View style={styles.statCard}>
          <Ionicons name="trending-up" size={24} color="#9884b4" />
          <Text style={styles.statNumber}>
            {formatCurrency(invoices.reduce((sum, inv) => sum + inv.totalAmount, 0))}
          </Text>
          <Text style={styles.statLabel}>إجمالي الإيرادات</Text>
        </View>
      </View>

      <View style={styles.actionButtons}>
        <TouchableOpacity style={styles.actionButton} onPress={createSampleInvoice}>
          <Ionicons name="add-circle" size={20} color="#fff" />
          <Text style={styles.actionButtonText}>إنشاء فاتورة</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionButton} onPress={createSamplePayout}>
          <Ionicons name="card" size={20} color="#fff" />
          <Text style={styles.actionButtonText}>إنشاء دفعة</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionButton} onPress={onRefresh}>
          <Ionicons name="refresh" size={20} color="#fff" />
          <Text style={styles.actionButtonText}>تحديث البيانات</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderInvoices = () => (
    <View style={styles.tabContent}>
      {invoices.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="document-text-outline" size={48} color="#ccc" />
          <Text style={styles.emptyText}>لا توجد فواتير بعد</Text>
          <TouchableOpacity style={styles.actionButton} onPress={createSampleInvoice}>
            <Text style={styles.actionButtonText}>إنشاء أول فاتورة</Text>
          </TouchableOpacity>
        </View>
      ) : (
        invoices.map((invoice) => (
          <View key={invoice.id} style={styles.listItem}>
            <View style={styles.listItemHeader}>
              <Text style={styles.listItemTitle}>{invoice.invoiceNumber}</Text>
              <Text style={styles.listItemAmount}>{formatCurrency(invoice.totalAmount)}</Text>
            </View>
            <Text style={styles.listItemSubtitle}>
              {invoice.customerName || 'لا يوجد اسم العميل'}
            </Text>
            <View style={styles.listItemFooter}>
              <Text style={styles.listItemDate}>{formatDate(invoice.createdAt)}</Text>
              <View style={[styles.statusBadge, { backgroundColor: invoice.status === 'PAID' ? '#4CAF50' : '#FF9800' }]}>
                <Text style={styles.statusText}>{invoice.status}</Text>
              </View>
            </View>
          </View>
        ))
      )}
    </View>
  );

  const renderPayouts = () => (
    <View style={styles.tabContent}>
      {payouts.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="card-outline" size={48} color="#ccc" />
          <Text style={styles.emptyText}>لا توجد مدفوعات بعد</Text>
          <TouchableOpacity style={styles.actionButton} onPress={createSamplePayout}>
            <Text style={styles.actionButtonText}>إنشاء أول دفعة</Text>
          </TouchableOpacity>
        </View>
      ) : (
        payouts.map((payout) => (
          <View key={payout.id} style={styles.listItem}>
            <View style={styles.listItemHeader}>
              <Text style={styles.listItemTitle}>Payout #{payout.id.slice(-6)}</Text>
              <Text style={styles.listItemAmount}>{formatCurrency(payout.totalAmount)}</Text>
            </View>
            <Text style={styles.listItemSubtitle}>
              صافي: {formatCurrency(payout.amountNet)} | رسوم: {formatCurrency(payout.fees)}
            </Text>
            <View style={styles.listItemFooter}>
              <Text style={styles.listItemDate}>{formatDate(payout.createdAt)}</Text>
              <View style={[styles.statusBadge, { backgroundColor: payout.status === 'COMPLETED' ? '#4CAF50' : '#FF9800' }]}>
                <Text style={styles.statusText}>{payout.status}</Text>
              </View>
            </View>
          </View>
        ))
      )}
    </View>
  );

  const renderAccounts = () => (
    <View style={styles.tabContent}>
      {accounts.map((account) => (
        <View key={account.id} style={styles.listItem}>
          <View style={styles.listItemHeader}>
            <Text style={styles.listItemTitle}>{account.accountCode}</Text>
            <Text style={styles.accountType}>{translateAccountType(account.accountType)}</Text>
          </View>
          <Text style={styles.listItemSubtitle}>{account.accountName}</Text>
        </View>
      ))}
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#9884b4" />
          <Text style={styles.loadingText}>جاري تحميل البيانات المحاسبية...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Ionicons name="calculator" size={32} color="#9884b4" />
        <Text style={styles.title}>لوحة المحاسبة</Text>
        <Text style={styles.subtitle}>البيانات المالية المباشرة</Text>
      </View>

      <View style={styles.tabBar}>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'overview' && styles.activeTab]} 
          onPress={() => setActiveTab('overview')}
        >
          <Ionicons name="grid" size={20} color={activeTab === 'overview' ? '#9884b4' : '#666'} />
          <Text style={[styles.tabText, activeTab === 'overview' && styles.activeTabText]}>نظرة عامة</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'invoices' && styles.activeTab]} 
          onPress={() => setActiveTab('invoices')}
        >
          <Ionicons name="document-text" size={20} color={activeTab === 'invoices' ? '#9884b4' : '#666'} />
          <Text style={[styles.tabText, activeTab === 'invoices' && styles.activeTabText]}>الفواتير</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'payouts' && styles.activeTab]} 
          onPress={() => setActiveTab('payouts')}
        >
          <Ionicons name="card" size={20} color={activeTab === 'payouts' ? '#9884b4' : '#666'} />
          <Text style={[styles.tabText, activeTab === 'payouts' && styles.activeTabText]}>المدفوعات</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'accounts' && styles.activeTab]} 
          onPress={() => setActiveTab('accounts')}
        >
          <Ionicons name="calculator" size={20} color={activeTab === 'accounts' ? '#9884b4' : '#666'} />
          <Text style={[styles.tabText, activeTab === 'accounts' && styles.activeTabText]}>الحسابات</Text>
        </TouchableOpacity>
      </View>

      <ScrollView 
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {activeTab === 'overview' && renderOverview()}
        {activeTab === 'invoices' && renderInvoices()}
        {activeTab === 'payouts' && renderPayouts()}
        {activeTab === 'accounts' && renderAccounts()}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  header: {
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#333',
    marginTop: 8,
    marginBottom: 4,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: '#9884b4',
  },
  tabText: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
    textAlign: 'center',
  },
  activeTabText: {
    color: '#9884b4',
    fontWeight: '600',
  },
  content: {
    flex: 1,
  },
  tabContent: {
    padding: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  statCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    width: '48%',
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 1,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '700',
    color: '#333',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  actionButton: {
    backgroundColor: '#9884b4',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    marginHorizontal: 4,
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
    textAlign: 'center',
  },
  listItem: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 1,
  },
  listItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  listItemTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    textAlign: 'right',
  },
  listItemAmount: {
    fontSize: 16,
    fontWeight: '700',
    color: '#9884b4',
  },
  listItemSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
    textAlign: 'right',
  },
  listItemFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  listItemDate: {
    fontSize: 12,
    color: '#999',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 10,
    color: '#fff',
    fontWeight: '600',
  },
  accountType: {
    fontSize: 12,
    color: '#9884b4',
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    padding: 48,
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
    marginTop: 16,
    marginBottom: 24,
    textAlign: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
    marginTop: 16,
    textAlign: 'center',
  },
}); 