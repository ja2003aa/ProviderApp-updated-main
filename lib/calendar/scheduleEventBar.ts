import { StyleSheet } from 'react-native';
import { DesignSystem } from '../../utils/designSystem';

/** Full-bleed schedule bar: square corners, grid hairline preserved at bottom. */
export const scheduleEventBarShell = {
  borderRadius: 0,
  borderBottomWidth: StyleSheet.hairlineWidth,
  borderBottomColor: DesignSystem.colors.calendarHairline,
  paddingHorizontal: 6,
  paddingVertical: 4,
} as const;

export function scheduleEventBarHeight(rawHeight: number): number {
  return Math.max(0, rawHeight - StyleSheet.hairlineWidth);
}
