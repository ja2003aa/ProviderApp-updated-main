import { DesignSystem } from '../../utils/designSystem';

/** Visible gap between back-to-back bars so they don't blend into one block. */
export const SCHEDULE_EVENT_DIVIDER = 2;

/** Full-bleed schedule bar: square corners, white divider at the bottom. */
export const scheduleEventBarShell = {
  borderRadius: 0,
  borderBottomWidth: SCHEDULE_EVENT_DIVIDER,
  borderBottomColor: DesignSystem.colors.calendarWorkingSlot,
  paddingHorizontal: 6,
  paddingVertical: 4,
} as const;

export function scheduleEventBarHeight(rawHeight: number): number {
  return Math.max(0, rawHeight - SCHEDULE_EVENT_DIVIDER);
}
