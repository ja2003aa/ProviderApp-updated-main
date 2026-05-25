import { subDays, format, startOfWeek, endOfWeek } from 'date-fns';
import { salesFirebaseApi } from '../sales/firebase';

function toDateKey(d: Date): string {
  return format(d, 'yyyy-MM-dd');
}

/** Today vs yesterday totals from Firestore `orders`. */
export async function getTodayEarnings(): Promise<{
  today: number;
  yesterday: number;
}> {
  const now = new Date();
  const start = subDays(now, 2);
  start.setHours(0, 0, 0, 0);
  const daily = await salesFirebaseApi.getDailySales('custom', start, now);
  return {
    today: daily[toDateKey(now)] ?? 0,
    yesterday: daily[toDateKey(subDays(now, 1))] ?? 0,
  };
}

/** Sun–Sat totals for current and previous week from Firestore `orders`. */
export async function getWeeklyEarnings(): Promise<{
  thisWeek: number[];
  lastWeek: number[];
}> {
  const now = new Date();
  const thisStart = startOfWeek(now, { weekStartsOn: 0 });
  const thisEnd = endOfWeek(now, { weekStartsOn: 0 });
  const lastStart = subDays(thisStart, 7);
  const lastEnd = subDays(thisEnd, 7);

  const daily = await salesFirebaseApi.getDailySales('custom', lastStart, thisEnd);

  const weekArray = (weekStart: Date): number[] => {
    const out: number[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      out.push(daily[toDateKey(d)] ?? 0);
    }
    return out;
  };

  return {
    thisWeek: weekArray(thisStart),
    lastWeek: weekArray(lastStart),
  };
}
