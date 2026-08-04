import { StyleSheet } from 'react-native';
import { DesignSystem } from '../../utils/designSystem';

const DS = DesignSystem.colors;

export const supportInboxStyles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f2f2f7',
  },
  listContent: {
    padding: 16,
    gap: 10,
  },
  rowCard: {
    width: '100%',
    backgroundColor: DS.white,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: DS.borderMedium,
  },
  rowTop: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  rowSubject: {
    flex: 1,
    fontFamily: DesignSystem.typography.fontFamily.semiBold,
    fontSize: 15,
    color: DS.textPrimary,
  },
  rowPreview: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: 13,
    color: DS.textSecondary,
    marginBottom: 8,
  },
  rowMeta: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowTime: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: 12,
    color: DS.textTertiary,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: DS.primaryLighter,
  },
  statusBadgeClosed: {
    backgroundColor: '#eceff1',
  },
  statusBadgeText: {
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: 11,
    color: DS.primaryDark,
  },
  statusBadgeTextClosed: {
    color: DS.textSecondary,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: DS.primary,
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 10,
  },
  emptyTitle: {
    fontFamily: DesignSystem.typography.fontFamily.semiBold,
    fontSize: 17,
    color: DS.textPrimary,
    textAlign: 'center',
  },
  emptyText: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: 14,
    lineHeight: 22,
    color: DS.textSecondary,
    textAlign: 'center',
  },
  footerBtn: {
    marginHorizontal: 16,
    marginTop: 8,
    backgroundColor: DS.primary,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
  },
  footerBtnText: {
    color: DS.white,
    fontFamily: DesignSystem.typography.fontFamily.bold,
    fontSize: 16,
  },
  errorBox: {
    margin: 16,
    padding: 14,
    borderRadius: 12,
    backgroundColor: '#fff3e0',
    gap: 8,
  },
  errorText: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: 14,
    color: DS.textPrimary,
    textAlign: 'center',
  },
  retryBtn: {
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: DS.primary,
  },
  retryBtnText: {
    color: DS.white,
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: 14,
  },
  composeCard: {
    margin: 16,
    padding: 16,
    borderRadius: 16,
    backgroundColor: DS.white,
    gap: 12,
    alignItems: 'stretch',
  },
  label: {
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: 14,
    color: DS.textPrimary,
  },
  categoryRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#f5f5f8',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: DS.borderMedium,
  },
  categoryChipActive: {
    backgroundColor: DS.primaryLighter,
    borderColor: DS.primary,
  },
  categoryChipText: {
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: 13,
    color: DS.textSecondary,
  },
  categoryChipTextActive: {
    color: DS.primaryDark,
  },
  messageInput: {
    minHeight: 140,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: DS.borderMedium,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: 15,
    color: DS.textPrimary,
    textAlignVertical: 'top',
  },
  submitBtn: {
    backgroundColor: DS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  submitBtnDisabled: {
    opacity: 0.5,
  },
  submitBtnText: {
    color: DS.white,
    fontFamily: DesignSystem.typography.fontFamily.bold,
    fontSize: 15,
  },
  closedFooter: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
    alignItems: 'stretch',
  },
  closedText: {
    textAlign: 'center',
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: 14,
    color: DS.textSecondary,
  },
  secondaryBtn: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: DS.primary,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: DS.white,
  },
  secondaryBtnText: {
    color: DS.primaryDark,
    fontFamily: DesignSystem.typography.fontFamily.semiBold,
    fontSize: 14,
  },
});
