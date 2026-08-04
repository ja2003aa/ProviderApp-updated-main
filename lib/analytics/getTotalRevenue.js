"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatSAR = void 0;
exports.totalRevenueForRange = totalRevenueForRange;
exports.previousRangeOf = previousRangeOf;
// Mock data for testing - replace with actual Firestore query when ready
async function totalRevenueForRange(range) {
    // TODO: Replace with actual Firestore query
    // const q = query(
    //   collection(db, 'payments'),
    //   where('status', '==', 'captured'),
    //   where('createdAt', '>=', range.start),
    //   where('createdAt', '<=', range.end),
    // );
    // const snap = await getDocs(q);
    // let sum = 0;
    // snap.forEach(d => {
    //   const data = d.data() as any;
    //   if (typeof data.amount === 'number') sum += data.amount;
    // });
    // return sum;
    // Mock data for testing
    const mockRevenue = Math.floor(Math.random() * 50000) + 10000; // 10k-60k SAR
    return mockRevenue;
}
function previousRangeOf(range) {
    const len = range.end - range.start + 1;
    const prevEnd = range.start - 1;
    const prevStart = prevEnd - (len - 1);
    return { start: prevStart, end: prevEnd };
}
const formatSAR = (n) => new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'SAR',
    maximumFractionDigits: 0
}).format(n);
exports.formatSAR = formatSAR;
