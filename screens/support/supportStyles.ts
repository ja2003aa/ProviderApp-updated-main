import { StyleSheet } from 'react-native';
import { DesignSystem } from '../../utils/designSystem';

const DS = DesignSystem.colors;

export const supportStyles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f2f2f7',
  },
  content: {
    padding: 16,
    gap: 16,
    alignItems: 'stretch',
  },
  tabRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 8,
    width: '100%',
  },
  tabChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: DS.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: DS.borderMedium,
  },
  tabChipActive: {
    backgroundColor: DS.primaryLighter,
    borderColor: DS.primary,
  },
  tabChipText: {
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: 14,
    color: DS.textSecondary,
  },
  tabChipTextActive: {
    color: DS.primaryDark,
    fontFamily: DesignSystem.typography.fontFamily.bold,
  },
  faqCard: {
    width: '100%',
    alignItems: 'stretch',
    backgroundColor: DS.white,
    borderRadius: 16,
    overflow: 'hidden',
  },
  faqItem: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: DS.borderMedium,
    paddingHorizontal: 16,
    paddingVertical: 14,
    width: '100%',
    alignItems: 'stretch',
  },
  faqQuestion: {
    fontFamily: DesignSystem.typography.fontFamily.semiBold,
    fontSize: 16,
    color: DS.textPrimary,
    marginBottom: 8,
  },
  faqAnswer: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: 14,
    lineHeight: 22,
    color: DS.textSecondary,
  },
  contactBtn: {
    width: '100%',
    backgroundColor: DS.primary,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  contactBtnText: {
    color: DS.white,
    fontFamily: DesignSystem.typography.fontFamily.bold,
    fontSize: 16,
  },
  introText: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: 14,
    lineHeight: 22,
    color: DS.textSecondary,
    marginBottom: 4,
  },
});
