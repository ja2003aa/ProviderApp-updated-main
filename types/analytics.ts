export type DateRange = { start: number; end: number }; // epoch ms

export type PresetKey = 'LAST_7D' | 'LAST_30D' | 'THIS_MONTH' | 'CUSTOM';

export type DashboardFilters = {
  range: DateRange;
  preset: PresetKey;
  setRange: (next: DateRange, preset?: PresetKey) => void;
}; 