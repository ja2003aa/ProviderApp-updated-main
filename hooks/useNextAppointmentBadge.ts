import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { getNextAppointmentBadgeText } from '../lib/calendar/nextAppointmentBadge';

export function useNextAppointmentBadge(
  start: Date | null | undefined,
  end: Date | null | undefined
): string | null {
  const [badge, setBadge] = useState<string | null>(() =>
    start && end ? getNextAppointmentBadgeText(start, end) : null
  );

  const refresh = useCallback(() => {
    if (!start || !end) {
      setBadge(null);
      return;
    }
    setBadge(getNextAppointmentBadgeText(start, end));
  }, [start, end]);

  useEffect(() => {
    refresh();
    const intervalId = setInterval(refresh, 60_000);
    return () => clearInterval(intervalId);
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  return badge;
}
