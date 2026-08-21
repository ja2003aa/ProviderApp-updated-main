import { StyleSheet } from 'react-native';
import { DesignSystem } from '../../utils/designSystem';
import { Rtl } from '../../lib/setupRTL';

/** مواقع ثابتة للصفوف — نفس CARD_ROW_LTR في الدعوات و Rtl.rowLtr في ساعات العمل */
export const SUPPORT_ROW_LTR = Rtl.rowLtr;

export const SUPPORT_BG = '#f2f2f7';
export const SUPPORT_DIVIDER = '#C6C6C8';
export const SUPPORT_CHEVRON = '#c7c7cc';

const DS = DesignSystem.colors;
const TYPO = DesignSystem.typography.fontFamily;

/** نفس TEXT_RTL في referral.tsx و ...Rtl.text في WeeklyHoursScreen */
export const SUPPORT_TEXT_RTL = Rtl.text;

export const supportRowStartStyle = {
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  justifyContent: 'flex-start' as const,
  gap: 6,
  minWidth: 36,
  flexShrink: 0 as const,
};

export const supportIconBoxStyle = {
  width: 40,
  height: 40,
  borderRadius: 20,
  backgroundColor: DS.white,
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: SUPPORT_DIVIDER,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
  flexShrink: 0 as const,
};

/** نص في صف LTR — نفس stepText في referral */
export const supportRowTextStyle = {
  flex: 1,
  minWidth: 0,
  ...Rtl.text,
};

/** فقرة كاملة العرض — نفس timezoneHint في WeeklyHoursScreen */
export const supportParagraphStyle = {
  width: '100%' as const,
  alignSelf: 'stretch' as const,
  ...Rtl.text,
};

export const supportBodyText = {
  fontFamily: TYPO.regular,
  fontSize: 14,
  lineHeight: 22,
  color: DS.textSecondary,
  ...supportParagraphStyle,
};

export const supportTitleText = {
  fontFamily: TYPO.medium,
  fontSize: 16,
  color: DS.textPrimary,
  ...supportParagraphStyle,
};

/** مسارات خطوات RTL: «المزيد» → «الحساب» → «المزيد» ← «الحساب» */
export function formatSupportStepArrows(text: string): string {
  return text.replace(/→/g, '←');
}
