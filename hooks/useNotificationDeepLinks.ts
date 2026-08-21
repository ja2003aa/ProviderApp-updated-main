import { useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';

function routeFromNotificationData(data: Record<string, unknown> | undefined) {
  if (!data) return;

  const type = typeof data.type === 'string' ? data.type : '';

  if (type === 'travel_booking_request') {
    const orderId = typeof data.orderId === 'string' ? data.orderId : '';
    const bookingId = typeof data.bookingId === 'string' ? data.bookingId : '';
    router.push({
      pathname: '/calendar',
      params: {
        travelApproval: '1',
        ...(orderId ? { orderId } : {}),
        ...(bookingId ? { bookingId } : {}),
      },
    });
    return;
  }

  if (type === 'appointment_reminder' || type === 'new_booking') {
    router.push('/calendar');
    return;
  }

  if (type === 'chat_message' || type === 'booking_chat') {
    const chatId =
      (typeof data.chatId === 'string' && data.chatId) ||
      (typeof data.bookingId === 'string' && data.bookingId) ||
      '';
    if (chatId) {
      router.push(`/chat/${chatId}`);
    }
  }
}

export function useNotificationDeepLinks(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return undefined;

    const openFromResponse = (response: Notifications.NotificationResponse | null) => {
      if (!response) return;
      const data = response.notification.request.content.data as Record<string, unknown> | undefined;
      routeFromNotificationData(data);
    };

    Notifications.getLastNotificationResponseAsync()
      .then(openFromResponse)
      .catch(() => {});

    const subscription = Notifications.addNotificationResponseReceivedListener(openFromResponse);
    return () => subscription.remove();
  }, [enabled]);
}
