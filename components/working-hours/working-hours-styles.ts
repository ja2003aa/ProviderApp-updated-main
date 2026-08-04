import { StyleSheet } from 'react-native';
import { DesignSystem } from '../../utils/designSystem';
import { Rtl } from '../../lib/setupRTL';

/** Matches `hoursScreenTitle` in calendar (عنوان «الدوام»). */
export const workingHoursScreenTitleStyle = {
  flex: 1,
  fontSize: 18,
  fontFamily: 'NotoNaskhArabic_600SemiBold',
  color: DesignSystem.colors.calendarTitle,
  ...Rtl.headerText,
} as const;

export const workingHoursScreenStyles = StyleSheet.create({
  screenTitle: workingHoursScreenTitleStyle,
});
