export type OffPeriod =
  | { date: string }
  | { startDate: string; endDate: string };

function ymdFromDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Expand off periods to individual YYYY-MM-DD keys for calendar UI */
export function expandOffPeriodsToDateSet(periods: OffPeriod[] | undefined): Set<string> {
  const out = new Set<string>();
  if (!periods?.length) return out;

  for (const period of periods) {
    if ('date' in period && period.date) {
      out.add(period.date);
      continue;
    }
    if ('startDate' in period && period.startDate && period.endDate) {
      const start = new Date(period.startDate + 'T12:00:00');
      const end = new Date(period.endDate + 'T12:00:00');
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        out.add(ymdFromDate(d));
      }
    }
  }
  return out;
}

function dateSetToOffPeriods(dates: Set<string>): OffPeriod[] {
  return Array.from(dates)
    .sort()
    .map((date) => ({ date }));
}

export function toggleOffPeriodDate(
  periods: OffPeriod[],
  dateYmd: string
): OffPeriod[] {
  const set = expandOffPeriodsToDateSet(periods);
  if (set.has(dateYmd)) {
    set.delete(dateYmd);
  } else {
    set.add(dateYmd);
  }
  return dateSetToOffPeriods(set);
}

export function addOffPeriodRange(
  periods: OffPeriod[],
  startYmd: string,
  endYmd: string
): OffPeriod[] {
  const set = expandOffPeriodsToDateSet(periods);
  const start = new Date(startYmd + 'T12:00:00');
  const end = new Date(endYmd + 'T12:00:00');
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    set.add(ymdFromDate(d));
  }
  return dateSetToOffPeriods(set);
}

export function removeOffPeriodDate(periods: OffPeriod[], dateYmd: string): OffPeriod[] {
  const set = expandOffPeriodsToDateSet(periods);
  set.delete(dateYmd);
  return dateSetToOffPeriods(set);
}
