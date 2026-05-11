import React, { createContext, useContext, useMemo, useState } from 'react';
import type { DashboardFilters, DateRange, PresetKey } from '../types/analytics';
import { getPresetRange } from '../utils/dateRanges';

const initial = getPresetRange('LAST_7D');

const DashboardFiltersContext = createContext<DashboardFilters>({
  range: initial.range,
  preset: initial.preset,
  setRange: () => {},
});

export const DashboardFiltersProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [range, setRangeState] = useState<DateRange>(initial.range);
  const [preset, setPreset] = useState<PresetKey>(initial.preset);

  const setRange = (next: DateRange, nextPreset?: PresetKey) => {
    setRangeState(next);
    if (nextPreset) setPreset(nextPreset);
  };

  const value = useMemo(() => ({ range, preset, setRange }), [range, preset]);

  return (
    <DashboardFiltersContext.Provider value={value}>
      {children}
    </DashboardFiltersContext.Provider>
  );
};

export const useDashboardFilters = () => useContext(DashboardFiltersContext); 