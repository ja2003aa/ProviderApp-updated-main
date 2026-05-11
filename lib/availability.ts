import { collection, doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { DAY_KEYS, DayKey, toLocalISODate } from './time';

export type TimeRange = { startMins: number; endMins: number };

export type WorkingTemplate = {
  timezone: string;
  weekly: Record<DayKey, TimeRange[]>;
  updatedAt?: number;
};

export type DayOverride = {
  date: string; // YYYY-MM-DD
  closed?: boolean;
  slots?: TimeRange[];
  updatedAt?: number;
};

const templateDocRef = (employeeId: string) =>
  doc(collection(doc(collection(db, 'employees'), employeeId), 'workingHours'), 'template');

const overrideDocRef = (employeeId: string, date: string) =>
  doc(collection(doc(collection(db, 'employees'), employeeId), 'workingHours'), `overrides/${date}`);

export const getWorkingTemplate = async (employeeId: string): Promise<WorkingTemplate> => {
  const ref = templateDocRef(employeeId);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    const data = snap.data() as WorkingTemplate;
    return data;
  }
  return {
    timezone: 'Asia/Riyadh',
    weekly: {
      sun: [],
      mon: [],
      tue: [],
      wed: [],
      thu: [],
      fri: [],
      sat: [],
    },
  };
};

export const saveWorkingTemplate = async (employeeId: string, template: WorkingTemplate): Promise<void> => {
  const ref = templateDocRef(employeeId);
  await setDoc(ref, template, { merge: true });
};

export const saveOverride = async (employeeId: string, override: DayOverride): Promise<void> => {
  const ref = overrideDocRef(employeeId, override.date);
  await setDoc(ref, override, { merge: true });
};

export const getAvailabilityForDate = async (employeeId: string, date: Date): Promise<TimeRange[]> => {
  const iso = toLocalISODate(date);
  const overrideRef = overrideDocRef(employeeId, iso);
  const overrideSnap = await getDoc(overrideRef);
  if (overrideSnap.exists()) {
    const data = overrideSnap.data() as DayOverride;
    if (data.closed) return [];
    if (Array.isArray(data.slots)) return data.slots;
  }
  const template = await getWorkingTemplate(employeeId);
  const dayIndex = date.getDay(); // 0 Sun
  const key = DAY_KEYS[dayIndex];
  return template.weekly[key] || [];
};



