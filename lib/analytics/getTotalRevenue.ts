import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../firebase';

type Range = { start: number; end: number };

// Mock data for testing - replace with actual Firestore query when ready
export async function totalRevenueForRange(range: Range): Promise<number> {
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

export function previousRangeOf(range: Range): Range {
  const len = range.end - range.start + 1;
  const prevEnd = range.start - 1;
  const prevStart = prevEnd - (len - 1);
  return { start: prevStart, end: prevEnd };
}

export const formatSAR = (n: number) =>
  new Intl.NumberFormat('en-US', { 
    style: 'currency', 
    currency: 'SAR', 
    maximumFractionDigits: 0 
  }).format(n); 