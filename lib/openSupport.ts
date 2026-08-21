import { router } from 'expo-router';

export const SUPPORT_INBOX_PATH = '/more/support-inbox';
export const NEW_SUPPORT_TICKET_PATH = '/more/support-inbox/compose';
export const SUPPORT_PAGE_PATH = '/more/support';

/** Route segment names that must not be treated as Firestore conversation IDs. */
export const RESERVED_SUPPORT_CONVERSATION_IDS = new Set(['new', 'compose']);

/** Always opens the inbox — never compose directly. */
export function openSupportContact(): void {
  openSupportInbox();
}

export function openSupportInbox(): void {
  router.push(SUPPORT_INBOX_PATH as never);
}

export function openSupportCompose(): void {
  router.push(NEW_SUPPORT_TICKET_PATH as never);
}

export function openNewSupportTicket(options?: { replace?: boolean }): void {
  if (options?.replace) {
    router.replace(NEW_SUPPORT_TICKET_PATH as never);
    return;
  }
  router.push(NEW_SUPPORT_TICKET_PATH as never);
}

export function openSupportConversation(conversationId: string): void {
  const id = String(conversationId || '').trim();
  if (!id) return;
  router.push(`/more/support-inbox/${id}` as never);
}
