import { router } from 'expo-router';

const SUPPORT_INBOX = '/more/support-inbox';
const SUPPORT_COMPOSE = '/more/support-inbox/compose';

/** Always opens the inbox — never compose directly. */
export function openSupportContact(): void {
  router.push(SUPPORT_INBOX as any);
}

export function openSupportInbox(): void {
  router.push(SUPPORT_INBOX as any);
}

export function openSupportCompose(): void {
  router.push(SUPPORT_COMPOSE as any);
}

export function openSupportConversation(conversationId: string): void {
  router.push(`/more/support-inbox/${conversationId}` as any);
}
