import React, { useEffect, useState } from 'react';
import KpiCard from '../KpiCard';
import { SarAmount } from '../../ui/SarAmount';
import { useDashboardFilters } from '../../../context/DashboardFiltersContext';
import { totalRevenueForRange, previousRangeOf } from '../../../lib/analytics/getTotalRevenue';
import { totalRevenueForRangeAggregated, previousRangeOf as previousRangeOfAggregated } from '../../../lib/analytics/getTotalRevenueAggregated';

// Feature flag: Set to true to use aggregated daily metrics, false for raw payments
const USE_AGGREGATED_TOTAL_REVENUE = true; // Changed to true to test aggregated

export default function TotalRevenueKpi() {
  const { range } = useDashboardFilters();
  const [loading, setLoading] = useState(true);
  const [value, setValue] = useState(0);
  const [deltaPct, setDeltaPct] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      console.log('🔄 Starting KPI fetch...', {
        dateRange: {
          start: new Date(range.start).toLocaleDateString(),
          end: new Date(range.end).toLocaleDateString()
        },
        usingAggregated: USE_AGGREGATED_TOTAL_REVENUE
      });
      try {
        let cur: number;
        let prev: number;
        
        if (USE_AGGREGATED_TOTAL_REVENUE) {
          // Use aggregated daily metrics
          cur = await totalRevenueForRangeAggregated(range);
          const prevRange = previousRangeOfAggregated(range);
          prev = await totalRevenueForRangeAggregated(prevRange);
        } else {
          // Use raw payments (current implementation)
          cur = await totalRevenueForRange(range);
          const prevRange = previousRangeOf(range);
          prev = await totalRevenueForRange(prevRange);
        }
        
        if (!cancelled) {
          setValue(cur);
          const denom = prev === 0 ? 0.0001 : prev;
          setDeltaPct((cur - prev) / denom);
          
          // Enhanced debug logging
          console.log('🔄 KPI Update:', {
            currentRevenue: cur,
            previousRevenue: prev,
            percentageChange: ((cur - prev) / denom) * 100,
            dateRange: {
              start: new Date(range.start).toLocaleDateString(),
              end: new Date(range.end).toLocaleDateString()
            },
            usingAggregated: USE_AGGREGATED_TOTAL_REVENUE,
            timestamp: new Date().toISOString()
          });
          
          // Visual indicator in console
          console.log(`💰 Revenue: ${cur.toLocaleString()} SAR | 📈 Change: ${((cur - prev) / denom) * 100 > 0 ? '▲' : '▼'} ${Math.abs(((cur - prev) / denom) * 100).toFixed(1)}%`);
        }
      } catch (error) {
        console.error('Error fetching revenue data:', error);
        if (!cancelled) {
          setValue(0);
          setDeltaPct(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [range.start, range.end]);

  return (
    <KpiCard
      title="إجمالي الإيراد"
      value={<SarAmount amount={value} style={{ fontSize: 22, fontWeight: '700' }} maximumFractionDigits={0} />}
      deltaPct={deltaPct}
      loading={loading}
      dataSource={USE_AGGREGATED_TOTAL_REVENUE ? "Aggregated" : "Mock Data"}
    />
  );
} 