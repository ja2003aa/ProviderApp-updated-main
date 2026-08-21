import { StyleSheet } from 'react-native';
import { Rtl } from '../../lib/setupRTL';
import { DesignSystem } from '../../utils/designSystem';
import {
  SUPPORT_DIVIDER,
  supportParagraphStyle,
  supportRowStartStyle,
  supportRowTextStyle,
} from './supportLayout';

const DS = DesignSystem.colors;
const TYPO = DesignSystem.typography.fontFamily;
const PURPLE = DS.primary;

export const supportStyles = StyleSheet.create({
  content: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 32,
    alignSelf: 'stretch',
    width: '100%',
  },
  tabContainer: {
    backgroundColor: DS.white,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: SUPPORT_DIVIDER,
  },
  tabScroll: {
    flexDirection: 'row',
    direction: 'rtl',
    paddingHorizontal: 8,
  },
  tab: {
    paddingHorizontal: 12,
    paddingVertical: 14,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: PURPLE,
  },
  tabText: {
    fontFamily: TYPO.medium,
    fontSize: 14,
    color: DS.textSecondary,
    ...Rtl.text,
  },
  activeTabText: {
    color: PURPLE,
    fontFamily: TYPO.semiBold,
  },
  tabContent: {
    gap: 8,
    alignSelf: 'stretch',
    width: '100%',
  },
  supportItem: {
    alignSelf: 'stretch',
    width: '100%',
    backgroundColor: DS.white,
    borderRadius: 16,
    padding: 16,
    ...DesignSystem.shadows.sm,
  },
  faqRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    width: '100%',
  },
  faqChevron: {
    flexShrink: 0,
    marginTop: 2,
    width: 18,
  },
  faqChevronSpacer: {
    width: 18,
    flexShrink: 0,
  },
  faqTitle: {
    fontFamily: TYPO.semiBold,
    fontSize: 16,
    color: DS.textPrimary,
    ...supportParagraphStyle,
  },
  faqDescription: {
    fontFamily: TYPO.regular,
    fontSize: 14,
    color: DS.textSecondary,
    lineHeight: 20,
    marginTop: 4,
    ...supportParagraphStyle,
  },
  expandedContent: {
    alignSelf: 'stretch',
    width: '100%',
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(60, 60, 67, 0.1)',
  },
  expandedRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    width: '100%',
  },
  expandedText: {
    flex: 1,
    minWidth: 0,
    fontFamily: TYPO.regular,
    fontSize: 14,
    color: DS.textPrimary,
    lineHeight: 22,
    ...supportRowTextStyle,
  },
  contactCard: {
    marginTop: 16,
    backgroundColor: DS.white,
    borderRadius: 16,
    padding: 16,
    gap: 10,
    ...DesignSystem.shadows.sm,
  },
  contactHint: {
    fontFamily: TYPO.regular,
    fontSize: 13,
    color: DS.textSecondary,
    ...supportParagraphStyle,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    minHeight: 48,
  },
  rowStart: supportRowStartStyle,
  contactLabel: {
    fontFamily: TYPO.medium,
    fontSize: 15,
    color: DS.textPrimary,
    ...supportParagraphStyle,
  },
  contactSubtitle: {
    fontFamily: TYPO.regular,
    fontSize: 12,
    color: DS.textSecondary,
    marginTop: 2,
    ...supportParagraphStyle,
  },
  contactIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: PURPLE,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
