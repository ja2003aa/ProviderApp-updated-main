import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';

/**
 * Wall-clock in ms, refreshed on an interval, on screen focus, and when app becomes active.
 * Uses useState (not useSyncExternalStore) so getSnapshot is not called with a new value every render.
 */
export function useTickingNowMs(intervalMs = 15_000): number {
  const [nowMs, setNowMs] = useState(() => Date.now());

  const refresh = useCallback(() => {
    setNowMs(Date.now());
  }, []);

  useEffect(() => {
    refresh();
    const intervalId = setInterval(refresh, intervalMs);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refresh();
      }
    });
    return () => {
      clearInterval(intervalId);
      subscription.remove();
    };
  }, [intervalMs, refresh]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  return nowMs;
}
