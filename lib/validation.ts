export type TimeRange = { startMins: number; endMins: number };

export const isValidRanges = (ranges: TimeRange[]): boolean => {
  for (const r of ranges) {
    if (r.startMins >= r.endMins) return false;
    if (r.startMins < 0 || r.endMins > 24 * 60) return false;
  }
  const sorted = [...ranges].sort((a, b) => a.startMins - b.startMins);
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const cur = sorted[i];
    if (cur.startMins < prev.endMins) return false; // overlap
  }
  return true;
};

export const isWithinRanges = (minutes: number, ranges: TimeRange[]): boolean => {
  return ranges.some(r => minutes >= r.startMins && minutes <= r.endMins);
};



