import type { Timestamp } from 'firebase/firestore';

export type SupportConversationStatus = 'open' | 'pending' | 'resolved' | 'closed';
export type SupportCategory =
  | 'payment'
  | 'booking'
  | 'account'
  | 'technical'
  | 'compliance'
  | 'other';

export type SupportConversation = {
  id: string;
  sourceApp: 'provider' | 'customer';
  userId: string;
  userName?: string;
  userPhone?: string;
  providerId?: string;
  providerName?: string;
  subject?: string;
  category?: SupportCategory;
  status: SupportConversationStatus;
  priority?: string;
  unreadCount?: number;
  unreadForUser?: number;
  lastMessage?: string;
  lastMessageAt?: Timestamp | null;
  lastMessageSenderRole?: 'provider' | 'admin' | 'customer';
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  hiddenForUser?: boolean;
  resolvedAt?: Timestamp | null;
};

export const SUPPORT_REOPEN_DAYS = 14;

export function isActiveSupportStatus(status?: string): boolean {
  return status === 'open' || status === 'pending';
}

export function isClosedSupportStatus(status?: string): boolean {
  return status === 'resolved' || status === 'closed';
}

export function timestampToMs(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'object' && value !== null && 'toMillis' in value) {
    return (value as Timestamp).toMillis();
  }
  if (typeof value === 'object' && value !== null && 'seconds' in value) {
    return ((value as { seconds: number }).seconds || 0) * 1000;
  }
  return 0;
}

export function canReopenSupportConversation(conversation: SupportConversation): boolean {
  if (!isClosedSupportStatus(conversation.status)) return false;
  const resolvedMs = timestampToMs(conversation.resolvedAt);
  if (!resolvedMs) return true;
  const cutoff = Date.now() - SUPPORT_REOPEN_DAYS * 24 * 60 * 60 * 1000;
  return resolvedMs >= cutoff;
}

export function sortSupportConversations(list: SupportConversation[]): SupportConversation[] {
  return [...list].sort((a, b) => {
    const aActive = isActiveSupportStatus(a.status);
    const bActive = isActiveSupportStatus(b.status);
    if (aActive !== bActive) return aActive ? -1 : 1;
    return timestampToMs(b.lastMessageAt) - timestampToMs(a.lastMessageAt);
  });
}

export function getSupportStatusLabel(status?: string): string {
  switch (status) {
    case 'open':
      return 'مفتوحة';
    case 'pending':
      return 'بانتظار ردكِ';
    case 'resolved':
      return 'تم الحل';
    case 'closed':
      return 'مغلقة';
    default:
      return 'غير معروف';
  }
}

export function getSupportCategoryLabel(category?: string): string {
  switch (category) {
    case 'payment':
      return 'المدفوعات';
    case 'booking':
      return 'الحجوزات';
    case 'account':
      return 'الحساب';
    case 'technical':
      return 'تقني';
    case 'compliance':
      return 'الامتثال';
    default:
      return 'أخرى';
  }
}

export function getTotalUnreadForUser(conversations: SupportConversation[]): number {
  return conversations.reduce((sum, item) => sum + (item.unreadForUser || 0), 0);
}
