import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTabScreenBottomPadding } from '../../../hooks/useTabScreenBottomPadding';
import Toolbar from '../../../components/insights/Toolbar';
import { DashboardFiltersProvider } from '../../../context/DashboardFiltersContext';
import { TAB_KEYS } from '../../../components/insights/Tabs';
import TotalRevenueKpi from '../../../components/insights/kpis/TotalRevenueKpi';
import { AppHeader } from '../../../components/ui';

export default function AnalyticsScreen() {
  const tabBottomPadding = useTabScreenBottomPadding();
  const [active, setActive] = useState<(typeof TAB_KEYS)[number]>('Overview');

  return (
    <DashboardFiltersProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: '#f2f2f7' }} edges={['left', 'right']}>
        <AppHeader />
        <ScrollView stickyHeaderIndices={[1]} contentContainerStyle={[styles.scroller, { paddingBottom: tabBottomPadding }]}>
          {/* 0) Title (centered container) */}
          <View style={styles.max}>
            <Text style={styles.title}>لوحة مؤشرات الأعمال</Text>
          </View>

          {/* 1) Sticky Toolbar (full-width wrapper + centered inner content) */}
          <View style={styles.stickyWrap}>
            <View style={styles.max}>
              <Toolbar activeTab={active} onChangeTab={setActive} />
            </View>
          </View>

          {/* 2) Page content (centered container) */}
          <View style={styles.max}>
            {/* KPI Cards Row */}
            <View style={styles.kpiRow}>
              <TotalRevenueKpi />
              {/* Later: other KPIs go here */}
            </View>
            
            <View style={styles.card}>
              <Text style={styles.cardTitle}>التبويب الحالي: {active === 'Overview' ? 'نظرة عامة' :
                active === 'Providers' ? 'المزوّدون' :
                active === 'Customers' ? 'العميلات' :
                active === 'Operations' ? 'العمليات' : 'السوق'}</Text>
              <Text style={styles.meta}>(ستظهر مؤشرات الأداء والرسوم البيانية هنا في المراحل القادمة)</Text>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </DashboardFiltersProvider>
  );
}



const styles = StyleSheet.create({
  scroller: {},
  // Center the inner column on wide screens, keep full width on small screens
  max: { width: '100%', maxWidth: 960, alignSelf: 'center' },
  // Full-width sticky bar with subtle bottom border
  stickyWrap: { backgroundColor: '#FFF', borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  // KPI cards row layout
  kpiRow: { 
    marginTop: 12, 
    marginHorizontal: 16, 
    gap: 12, 
    flexDirection: 'row', 
    flexWrap: 'wrap', 
    justifyContent: 'flex-end' 
  },
  title: { 
    fontSize: 24, 
    fontWeight: '700', 
    paddingHorizontal: 16, 
    paddingTop: 6, 
    paddingBottom: 4, 
    color: '#333', 
    textAlign: 'right',
    fontFamily: 'NotoNaskhArabic_700Bold',
  },
  card: { 
    marginTop: 12, 
    marginHorizontal: 16, 
    borderRadius: 18, 
    borderWidth: 1,
    borderColor: '#EFEFF4', 
    backgroundColor: '#FFF', 
    padding: 16,
    shadowColor: '#000', 
    shadowOpacity: 0.05, 
    shadowRadius: 8, 
    shadowOffset: { width: 0, height: 2 },
  },
  cardTitle: { 
    fontSize: 16, 
    fontWeight: '600', 
    marginBottom: 6, 
    color: '#333333', 
    textAlign: 'right', 
    fontFamily: 'NotoNaskhArabic_600SemiBold' 
  },
  meta: { 
    fontSize: 12, 
    color: '#6B7280', 
    textAlign: 'right',
    fontFamily: 'NotoNaskhArabic_400Regular',
  },
});
