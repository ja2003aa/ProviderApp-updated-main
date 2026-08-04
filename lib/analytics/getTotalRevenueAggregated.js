"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.totalRevenueForRangeAggregated = totalRevenueForRangeAggregated;
exports.previousRangeOfAggregated = previousRangeOfAggregated;
exports.formatSARAggregated = formatSARAggregated;
// Mock aggregated daily revenue data
const mockAggregatedData = [
    { date: '2024-01-01', revenue: 1500 },
    { date: '2024-01-02', revenue: 2200 },
    { date: '2024-01-03', revenue: 1800 },
    { date: '2024-01-04', revenue: 2500 },
    { date: '2024-01-05', revenue: 2100 },
    { date: '2024-01-06', revenue: 2800 },
    { date: '2024-01-07', revenue: 3200 },
    { date: '2024-01-08', revenue: 1900 },
    { date: '2024-01-09', revenue: 2400 },
    { date: '2024-01-10', revenue: 2600 },
    { date: '2024-01-11', revenue: 1800 },
    { date: '2024-01-12', revenue: 2200 },
    { date: '2024-01-13', revenue: 2900 },
    { date: '2024-01-14', revenue: 3100 },
    { date: '2024-01-15', revenue: 2000 },
    { date: '2024-01-16', revenue: 2500 },
    { date: '2024-01-17', revenue: 2700 },
    { date: '2024-01-18', revenue: 1900 },
    { date: '2024-01-19', revenue: 2300 },
    { date: '2024-01-20', revenue: 2800 },
    { date: '2024-01-21', revenue: 3000 },
    { date: '2024-01-22', revenue: 2100 },
    { date: '2024-01-23', revenue: 2400 },
    { date: '2024-01-24', revenue: 2600 },
    { date: '2024-01-25', revenue: 1800 },
    { date: '2024-01-26', revenue: 2200 },
    { date: '2024-01-27', revenue: 2900 },
    { date: '2024-01-28', revenue: 3100 },
    { date: '2024-01-29', revenue: 2000 },
    { date: '2024-01-30', revenue: 2500 },
    { date: '2024-01-31', revenue: 2700 },
];
async function totalRevenueForRangeAggregated(range) {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 100));
    const startDate = new Date(range.start);
    const endDate = new Date(range.end);
    // Filter data within the date range
    const filteredData = mockAggregatedData.filter(item => {
        const itemDate = new Date(item.date);
        return itemDate >= startDate && itemDate <= endDate;
    });
    // Sum up the revenue for the date range
    const totalRevenue = filteredData.reduce((sum, item) => sum + item.revenue, 0);
    console.log(`📊 Aggregated Revenue for ${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}: ${totalRevenue} SAR`);
    return totalRevenue;
}
function previousRangeOfAggregated(range) {
    const startDate = new Date(range.start);
    const endDate = new Date(range.end);
    const duration = endDate.getTime() - startDate.getTime();
    const previousEndDate = new Date(startDate.getTime() - 24 * 60 * 60 * 1000); // One day before start
    const previousStartDate = new Date(previousEndDate.getTime() - duration);
    return {
        start: previousStartDate,
        end: previousEndDate
    };
}
function formatSARAggregated(amount) {
    return `${amount.toLocaleString()} ر.س`;
}
