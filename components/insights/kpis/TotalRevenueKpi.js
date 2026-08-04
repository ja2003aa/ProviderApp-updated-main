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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = TotalRevenueKpi;
const react_1 = __importStar(require("react"));
const KpiCard_1 = __importDefault(require("../KpiCard"));
const DashboardFiltersContext_1 = require("../../../context/DashboardFiltersContext");
const getTotalRevenue_1 = require("../../../lib/analytics/getTotalRevenue");
const getTotalRevenueAggregated_1 = require("../../../lib/analytics/getTotalRevenueAggregated");
// Feature flag: Set to true to use aggregated daily metrics, false for raw payments
const USE_AGGREGATED_TOTAL_REVENUE = true; // Changed to true to test aggregated
function TotalRevenueKpi() {
    const { range } = (0, DashboardFiltersContext_1.useDashboardFilters)();
    const [loading, setLoading] = (0, react_1.useState)(true);
    const [value, setValue] = (0, react_1.useState)(0);
    const [deltaPct, setDeltaPct] = (0, react_1.useState)(null);
    (0, react_1.useEffect)(() => {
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
                let cur;
                let prev;
                if (USE_AGGREGATED_TOTAL_REVENUE) {
                    // Use aggregated daily metrics
                    cur = await (0, getTotalRevenueAggregated_1.totalRevenueForRangeAggregated)(range);
                    const prevRange = (0, getTotalRevenueAggregated_1.previousRangeOf)(range);
                    prev = await (0, getTotalRevenueAggregated_1.totalRevenueForRangeAggregated)(prevRange);
                }
                else {
                    // Use raw payments (current implementation)
                    cur = await (0, getTotalRevenue_1.totalRevenueForRange)(range);
                    const prevRange = (0, getTotalRevenue_1.previousRangeOf)(range);
                    prev = await (0, getTotalRevenue_1.totalRevenueForRange)(prevRange);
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
            }
            catch (error) {
                console.error('Error fetching revenue data:', error);
                if (!cancelled) {
                    setValue(0);
                    setDeltaPct(null);
                }
            }
            finally {
                if (!cancelled)
                    setLoading(false);
            }
        })();
        return () => { cancelled = true; };
    }, [range.start, range.end]);
    return (<KpiCard_1.default title="إجمالي الإيراد" value={USE_AGGREGATED_TOTAL_REVENUE ? (0, getTotalRevenueAggregated_1.formatSAR)(value) : (0, getTotalRevenue_1.formatSAR)(value)} deltaPct={deltaPct} loading={loading} dataSource={USE_AGGREGATED_TOTAL_REVENUE ? "Aggregated" : "Mock Data"}/>);
}
