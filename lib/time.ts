export type DayKey = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';

export const DAY_KEYS: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export const fromMinutes = (minutesAfterMidnight: number): Date => {
  const date = new Date();
  const hours = Math.floor(minutesAfterMidnight / 60);
  const minutes = minutesAfterMidnight % 60;
  date.setHours(hours, minutes, 0, 0);
  return date;
};

export const toMinutes = (date: Date): number => {
  return date.getHours() * 60 + date.getMinutes();
};

export const toLocalISODate = (date: Date): string => {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, '0');
  const d = `${date.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const dayKeyFromDate = (date: Date): DayKey => {
  const dayIndex = date.getDay(); // 0 (Sun) - 6 (Sat)
  return DAY_KEYS[dayIndex];
};



