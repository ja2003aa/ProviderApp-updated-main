import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Alert } from 'react-native';
import { doc, onSnapshot } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { usePermissions } from '../../hooks/usePermissions';
import { providerFirebaseApi as providerApi } from '../../lib/provider/firebase-provider-api';
import type { ProviderProfile } from '../../lib/provider/types';
import type { TimeRange } from '../../lib/availability';
import {
  scheduleTemplateToWorkingTemplate,
  workingWeeklyToScheduleTemplate,
} from '../../lib/calendar/scheduleTemplateAvailability';
import type { OffPeriod } from '../../lib/calendar/offPeriodsHelpers';
import { expandOffPeriodsToDateSet } from '../../lib/calendar/offPeriodsHelpers';
import { isValidRanges } from '../../lib/validation';
import { db } from '../../lib/firebase';
import { getMinNoticeSummary } from '../../lib/booking/bookingWindow';

export type DayKey = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';

export const DAYS: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
export const DAY_LABELS: Record<DayKey, string> = {
  sun: 'الأحد',
  mon: 'الاثنين',
  tue: 'الثلاثاء',
  wed: 'الأربعاء',
  thu: 'الخميس',
  fri: 'الجمعة',
  sat: 'السبت',
};

export type WorkingHoursEmployee = {
  id: string;
  name: string;
};

export type WorkingHoursContextValue = {
  tabBottomPadding: number;
  user: ReturnType<typeof useAuth>['user'];
  isAdmin: boolean;
  isEmployee: boolean;
  selectedEmployeeId: string;
  setSelectedEmployeeId: (id: string) => void;
  isAllEmployees: boolean;
  setIsAllEmployees: (value: boolean) => void;
  weekly: Record<DayKey, TimeRange[]>;
  setWeekly: React.Dispatch<React.SetStateAction<Record<DayKey, TimeRange[]>>>;
  timezone: string;
  offPeriods: OffPeriod[];
  setOffPeriods: React.Dispatch<React.SetStateAction<OffPeriod[]>>;
  showEmployeeDropdown: boolean;
  setShowEmployeeDropdown: React.Dispatch<React.SetStateAction<boolean>>;
  profile: ProviderProfile | null;
  setProfile: React.Dispatch<React.SetStateAction<ProviderProfile | null>>;
  teamEmployees: WorkingHoursEmployee[];
  onSaveWeekly: () => Promise<void>;
  onSaveVacations: () => Promise<void>;
  handleCopyToAll: (fromDay: DayKey) => void;
  workingDaysCount: number;
  vacationDaysCount: number;
  workingDaysSummary: () => string;
  workingHoursSummary: () => string;
  maxBookingSummary: () => string;
  minNoticeSummary: () => string;
};

const WorkingHoursContext = createContext<WorkingHoursContextValue | null>(null);

export function useWorkingHours(): WorkingHoursContextValue {
  const value = useContext(WorkingHoursContext);
  if (!value) {
    throw new Error('useWorkingHours must be used within WorkingHoursProvider');
  }
  return value;
}

type Props = {
  employeeId: string;
  tabBottomPadding: number;
  children: React.ReactNode;
};

export function WorkingHoursProvider({ employeeId: initialEmployeeId, tabBottomPadding, children }: Props) {
  const { user } = useAuth();
  const { isAdmin, isEmployee } = usePermissions();

  const employeeIdForEmployee = user?.employeeId || user?.teamMemberId || initialEmployeeId || '1';
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(
    isEmployee ? employeeIdForEmployee : initialEmployeeId || '1'
  );
  const [isAllEmployees, setIsAllEmployees] = useState(false);
  const [weekly, setWeekly] = useState<Record<DayKey, TimeRange[]>>({
    sun: [],
    mon: [],
    tue: [],
    wed: [],
    thu: [],
    fri: [],
    sat: [],
  });
  const [timezone, setTimezone] = useState('Asia/Riyadh');
  const [offPeriods, setOffPeriods] = useState<OffPeriod[]>([]);
  const [showEmployeeDropdown, setShowEmployeeDropdown] = useState(false);
  const [profile, setProfile] = useState<ProviderProfile | null>(null);

  const teamEmployees: WorkingHoursEmployee[] = useMemo(() => {
    return (profile?.team || []).map((m) => ({
      id: m.id,
      name: m.name || 'خبيرة',
    }));
  }, [profile?.team]);

  useEffect(() => {
    (async () => {
      try {
        const p = await providerApi.getProfile();
        setProfile(p);
      } catch (e) {
        console.error('Failed to load profile for working hours:', e);
      }
    })();
  }, []);

  useEffect(() => {
    if (isEmployee || isAllEmployees || !profile?.team?.length) return;
    const accountOwner = profile.team.find((m) => m.employeeRole === 'admin');
    const ownerId = accountOwner?.id || profile.id;
    if (ownerId && selectedEmployeeId !== ownerId) {
      setSelectedEmployeeId(ownerId);
    }
  }, [profile?.team, profile?.id, isEmployee, isAllEmployees]);

  useEffect(() => {
    const stylistDocId = user?.stylistId || user?.id;
    if (!stylistDocId) return;
    const ref = doc(db, 'stylists', stylistDocId);
    return onSnapshot(ref, (snap) => {
      if (!snap.exists()) return;
      const team = (snap.data().team as ProviderProfile['team']) || [];
      setProfile((prev) => (prev ? { ...prev, team } : ({ ...prev!, team } as ProviderProfile)));
    });
  }, [user?.stylistId, user?.id]);

  useEffect(() => {
    if (isAllEmployees) return;
    const member = profile?.team?.find((t) => t.id === selectedEmployeeId);
    const tpl = scheduleTemplateToWorkingTemplate(member?.scheduleTemplate);
    setWeekly(tpl.weekly);
    setTimezone(tpl.timezone || 'Asia/Riyadh');
    setOffPeriods((member?.offPeriods as OffPeriod[]) || []);
  }, [selectedEmployeeId, isAllEmployees, profile?.team]);

  const notifySaved = () => {
    if ((global as { onWorkingHoursSaved?: () => void }).onWorkingHoursSaved) {
      (global as { onWorkingHoursSaved?: () => void }).onWorkingHoursSaved?.();
    }
  };

  const persistTeamForEmployee = async (
    patch: { scheduleTemplate?: Record<string, { start: string; end: string }>; offPeriods?: OffPeriod[] },
    allEmployees: boolean
  ) => {
    const loadedProfile = profile || (await providerApi.getProfile());
    const team = [...(loadedProfile.team || [])];

    if (allEmployees) {
      if (team.length === 0) {
        team.push({
          id: selectedEmployeeId || loadedProfile.id,
          name: loadedProfile.name || 'Owner',
          role: 'stylist',
          employeeRole: 'admin',
          ...patch,
        });
      } else {
        for (let i = 0; i < team.length; i++) {
          team[i] = { ...team[i], ...patch };
          if (patch.offPeriods && patch.offPeriods.length === 0) {
            const { offPeriods: _o, ...rest } = team[i] as Record<string, unknown>;
            team[i] = rest as (typeof team)[number];
          }
          if (patch.scheduleTemplate && Object.keys(patch.scheduleTemplate).length === 0) {
            const { scheduleTemplate: _s, ...rest } = team[i] as Record<string, unknown>;
            team[i] = rest as (typeof team)[number];
          }
        }
      }
    } else {
      let idx = team.findIndex((t) => t.id === selectedEmployeeId);

      if (idx < 0 && team.length === 0) {
        team.push({
          id: selectedEmployeeId || loadedProfile.id,
          name: loadedProfile.name || 'صاحبة الحساب',
          role: 'صاحبة الحساب',
          employeeRole: 'admin',
        });
        idx = 0;
      }

      if (idx < 0) {
        Alert.alert('خطأ', 'لم يتم العثور على الخبيرة في الفريق.');
        return false;
      }
      const next = { ...team[idx], ...patch };
      if (!patch.offPeriods?.length) delete (next as Record<string, unknown>).offPeriods;
      if (patch.scheduleTemplate && Object.keys(patch.scheduleTemplate).length === 0) {
        delete (next as Record<string, unknown>).scheduleTemplate;
      }
      team[idx] = next;
    }

    await providerApi.updateProfile({ team });
    setProfile({ ...loadedProfile, team });
    notifySaved();
    return true;
  };

  const onSaveWeekly = useCallback(async () => {
    for (const d of DAYS) {
      if (!isValidRanges(weekly[d] || [])) {
        Alert.alert('ساعات غير صالحة', `يرجى إصلاح التداخلات أو أوقات البداية/النهاية لليوم: ${DAY_LABELS[d]}`);
        return;
      }
    }

    const scheduleTemplate = workingWeeklyToScheduleTemplate(weekly);
    const ok = await persistTeamForEmployee({ scheduleTemplate }, isAllEmployees);
    if (ok) {
      Alert.alert(
        'تم الحفظ',
        isAllEmployees
          ? 'تم تحديث ساعات العمل لجميع الخبيرات.'
          : `تم تحديث ساعات العمل لـ ${teamEmployees.find((e) => e.id === selectedEmployeeId)?.name || 'الخبيرة'}.`
      );
    }
  }, [isAllEmployees, selectedEmployeeId, teamEmployees, weekly]);

  const onSaveVacations = useCallback(async () => {
    const ok = await persistTeamForEmployee(
      { offPeriods: offPeriods.length > 0 ? offPeriods : [] },
      isAllEmployees
    );
    if (ok) {
      Alert.alert('تم الحفظ', 'تم تحديث الإجازات.');
    }
  }, [isAllEmployees, offPeriods]);

  const handleCopyToAll = useCallback((fromDay: DayKey) => {
    const base = weekly[fromDay] || [];
    const next = DAYS.reduce((acc, d) => ({ ...acc, [d]: [...base] }), {} as Record<DayKey, TimeRange[]>);
    setWeekly(next);
  }, [weekly]);

  const workingDaysCount = DAYS.filter((d) => (weekly[d] || []).length > 0).length;
  const vacationDaysCount = expandOffPeriodsToDateSet(offPeriods).size;

  const workingDaysSummary = useCallback((): string => {
    const workingDays = DAYS.filter((d) => (weekly[d] || []).length > 0);
    if (workingDays.length === 0) return 'لم يتم تحديد ساعات العمل';
    if (workingDays.length === 7) return 'جميع الأيام';
    return workingDays.map((d) => DAY_LABELS[d]).join('، ');
  }, [weekly]);

  const workingHoursSummary = useCallback((): string => {
    const workingDays = DAYS.filter((d) => (weekly[d] || []).length > 0);
    if (workingDays.length === 0) return '';

    const first = weekly[workingDays[0]];
    const allSame = workingDays.every((d) => {
      const ranges = weekly[d];
      if (ranges.length !== first.length) return false;
      return ranges.every((r, i) => r.startMins === first[i].startMins && r.endMins === first[i].endMins);
    });

    if (allSame && first.length > 0) {
      const h = (mins: number) => {
        const hh = Math.floor(mins / 60);
        const mm = mins % 60;
        return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
      };
      return first.map((r) => `${h(r.startMins)} - ${h(r.endMins)}`).join(' ، ');
    }
    return 'ساعات مختلفة حسب اليوم';
  }, [weekly]);

  const maxBookingSummary = useCallback((): string => {
    if (!profile?.maxBookingPeriodType) return 'غير محددة';
    if (profile.maxBookingPeriodType === 'months' && profile.maxBookingMonths) {
      return `${profile.maxBookingMonths} ${profile.maxBookingMonths === 1 ? 'شهر' : 'أشهر'}`;
    }
    if (profile.maxBookingPeriodType === 'custom' && profile.maxBookingDate) {
      return `حتى ${profile.maxBookingDate}`;
    }
    return 'محددة';
  }, [profile]);

  const minNoticeSummary = useCallback((): string => {
    if (!profile) return 'غير محددة';
    return getMinNoticeSummary(profile);
  }, [profile]);

  const value = useMemo<WorkingHoursContextValue>(
    () => ({
      tabBottomPadding,
      user,
      isAdmin,
      isEmployee,
      selectedEmployeeId,
      setSelectedEmployeeId,
      isAllEmployees,
      setIsAllEmployees,
      weekly,
      setWeekly,
      timezone,
      offPeriods,
      setOffPeriods,
      showEmployeeDropdown,
      setShowEmployeeDropdown,
      profile,
      setProfile,
      teamEmployees,
      onSaveWeekly,
      onSaveVacations,
      handleCopyToAll,
      workingDaysCount,
      vacationDaysCount,
      workingDaysSummary,
      workingHoursSummary,
      maxBookingSummary,
      minNoticeSummary,
    }),
    [
      tabBottomPadding,
      user,
      isAdmin,
      isEmployee,
      selectedEmployeeId,
      isAllEmployees,
      weekly,
      timezone,
      offPeriods,
      showEmployeeDropdown,
      profile,
      teamEmployees,
      onSaveWeekly,
      onSaveVacations,
      handleCopyToAll,
      workingDaysCount,
      vacationDaysCount,
      workingDaysSummary,
      workingHoursSummary,
      maxBookingSummary,
      minNoticeSummary,
    ]
  );

  return <WorkingHoursContext.Provider value={value}>{children}</WorkingHoursContext.Provider>;
}
