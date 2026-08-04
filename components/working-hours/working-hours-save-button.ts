import { StyleSheet } from 'react-native';
import { DesignSystem } from '../../utils/designSystem';
import { Rtl } from '../../lib/setupRTL';

export const WORKING_HOURS_SAVE_LABEL = 'حفظ';

export const workingHoursButtonWidth = {
  alignSelf: 'center' as const,
  width: '68%' as const,
  maxWidth: 300,
};

export const workingHoursSaveButtonStyles = StyleSheet.create({
  button: {
    ...workingHoursButtonWidth,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: DesignSystem.colors.primaryLight,
    alignItems: 'center',
  },
  buttonWithTopMargin: {
    marginTop: 20,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 15,
    ...Rtl.text,
  },
});
