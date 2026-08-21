import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { formatAppTime } from '../utils';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';

// Configure dayjs plugins
dayjs.extend(utc);
dayjs.extend(timezone);

// Constants
const SAUDI_TZ = 'Asia/Riyadh';
const REMINDER_CHANNEL_ID = 'reminders';
const BOOKINGS_CHANNEL_ID = 'bookings';

// Storage for notification IDs (in a real app, this would be in AsyncStorage or a database)
const notificationStore: Record<string, string> = {};

function getReminderIdentifier(appointmentId: string): string {
  const safeId = String(appointmentId).replace(/[^a-zA-Z0-9_]/g, '_');
  return `appt_reminder_${safeId}`;
}

async function findScheduledRemindersForAppointment(
  appointmentId: string
): Promise<Notifications.NotificationRequest[]> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const stableId = getReminderIdentifier(appointmentId);
  return scheduled.filter((notification) => {
    if (notification.identifier === stableId) return true;
    const data = notification.content.data as Record<string, unknown> | undefined;
    return data?.appointmentId === appointmentId && data?.type === 'appointment_reminder';
  });
}

async function cancelAllRemindersForAppointment(appointmentId: string): Promise<void> {
  const matches = await findScheduledRemindersForAppointment(appointmentId);
  await Promise.all(
    matches.map((notification) =>
      Notifications.cancelScheduledNotificationAsync(notification.identifier).catch(() => {})
    )
  );
  delete notificationStore[appointmentId];
}

async function syncNotificationStoreFromDevice(): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const notification of scheduled) {
    const data = notification.content.data as Record<string, unknown> | undefined;
    const appointmentId = data?.appointmentId;
    if (typeof appointmentId === 'string' && data?.type === 'appointment_reminder') {
      notificationStore[appointmentId] = notification.identifier;
    }
  }
}

export class NotificationService {
  private static instance: NotificationService;
  private expoPushToken: string | null = null;

  private constructor() {}

  public static getInstance(): NotificationService {
    if (!NotificationService.instance) {
      NotificationService.instance = new NotificationService();
    }
    return NotificationService.instance;
  }

  // Initialize notifications with proper setup
  async initialize(): Promise<string | null> {
    try {

      // Set up notification handler
      Notifications.setNotificationHandler({
        handleNotification: async () => ({ 
          shouldShowAlert: true, 
          shouldPlaySound: true, 
          shouldSetBadge: false,
          shouldShowBanner: true,
          shouldShowList: true
        }),
      });

      // Request permissions
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      
      if (finalStatus !== 'granted') {
        return null;
      }

      // Set up Android channel
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
          name: 'Reminders',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#FF231F7C',
          sound: 'default',
        });
        await Notifications.setNotificationChannelAsync(BOOKINGS_CHANNEL_ID, {
          name: 'Bookings',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#9884B4',
          sound: 'default',
        });
      }

      // Get push token for remote notifications (dev build / production)
      if (Device.isDevice) {
        try {
          const projectId =
            Constants.expoConfig?.extra?.eas?.projectId ??
            Constants.easConfig?.projectId;
          const token = await Notifications.getExpoPushTokenAsync(
            projectId ? { projectId } : undefined
          );
          this.expoPushToken = token.data;
        } catch (error) {
          this.expoPushToken = null;
        }
      }

      await syncNotificationStoreFromDevice();
      return 'notifications-enabled';
    } catch (error) {
      console.error('❌ Error initializing notifications:', error);
      return null;
    }
  }

  // Schedule a notification for exactly 1 hour before appointment
  async scheduleOneHourBefore(appointment: {
    id: string;
    title: string;
    start: Date;
    end: Date;
    employeeId: string;
  }, soundName: string = 'default'): Promise<string | null> {
    try {

      // Cancel any existing notification for this appointment (including legacy duplicates)
      await cancelAllRemindersForAppointment(appointment.id);

      // Calculate notification time: 1 hour before appointment
      const appointmentTime = new Date(appointment.start);
      const notificationTime = new Date(appointmentTime.getTime() - (60 * 60 * 1000)); // 1 hour = 60 * 60 * 1000 ms
      
      const now = new Date();
      

      // If notification time is in the past, don't schedule it
      if (notificationTime <= now) {
        return null; // Don't schedule notification if it's already past
      }

      const finalNotificationTime = notificationTime;

      // Format time for display
      const appointmentTimeStr = formatAppTime(appointmentTime);

      const reminderIdentifier = getReminderIdentifier(appointment.id);

      // Schedule the notification (only once, no repeats)
      const notificationId = await Notifications.scheduleNotificationAsync({
        identifier: reminderIdentifier,
        content: {
          title: 'تذكير بالموعد',
          body: `موعد ${appointment.title} بعد ساعة واحدة (${appointmentTimeStr})`,
          sound: soundName,
          data: { 
            appointmentId: appointment.id,
            appointmentTitle: appointment.title,
            appointmentTime: appointmentTime.toISOString(),
            type: 'appointment_reminder'
          },
        },
        trigger: {
          type: 'date',
          date: finalNotificationTime,
          repeats: false, // Important: notification shows only once
        },
        ...(Platform.OS === 'android' && { channelId: REMINDER_CHANNEL_ID }),
      });

      // Store the notification ID for later cancellation
      notificationStore[appointment.id] = notificationId;

      
      return notificationId;
    } catch (error) {
      console.error('❌ Error scheduling notification:', error);
      return null;
    }
  }

  // Cancel reminder for a specific appointment
  async cancelReminder(appointmentId: string): Promise<void> {
    try {
      await cancelAllRemindersForAppointment(appointmentId);
    } catch (error) {
      console.error('Error cancelling notification:', error);
    }
  }

  // Healing pass: Re-schedule notifications for upcoming appointments
  async healNotifications(appointments: Array<{
    id: string;
    title: string;
    start: Date;
    end: Date;
    employeeId: string;
    notificationId?: string;
    bookingStatus?: string;
  }>): Promise<void> {
    try {
      await syncNotificationStoreFromDevice();

      const now = dayjs().utc();
      const next48Hours = now.add(48, 'hour');

      const upcomingAppointments = appointments.filter(appointment => {
        const status = appointment.bookingStatus;
        if (status === 'cancelled_by_user' || status === 'cancelled_by_provider') {
          return false;
        }
        const appointmentTime = dayjs(appointment.start).utc();
        return appointmentTime.isAfter(now) && appointmentTime.isBefore(next48Hours);
      });


      for (const appointment of upcomingAppointments) {
        const existing = await findScheduledRemindersForAppointment(appointment.id);

        if (existing.length > 1) {
          for (let i = 1; i < existing.length; i += 1) {
            await Notifications.cancelScheduledNotificationAsync(existing[i].identifier).catch(() => {});
          }
        }

        if (existing.length >= 1) {
          notificationStore[appointment.id] = existing[0].identifier;
          continue;
        }

        await this.scheduleOneHourBefore(appointment);
      }
    } catch (error) {
      console.error('Error during healing pass:', error);
    }
  }

  // Send immediate test notification
  async sendImmediateNotification(title: string, body: string, data?: any, soundName: string = 'default'): Promise<string | null> {
    try {
      
      const notificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          sound: soundName,
          data,
        },
        trigger: {
          type: 'timeInterval',
          seconds: 2,
        },
        ...(Platform.OS === 'android' && { channelId: REMINDER_CHANNEL_ID }),
      });

      return notificationId;
    } catch (error) {
      console.error('❌ Error sending test notification:', error);
      return null;
    }
  }

  // Get all scheduled notifications
  async getScheduledNotifications(): Promise<Notifications.NotificationRequest[]> {
    try {
      const notifications = await Notifications.getAllScheduledNotificationsAsync();
      notifications.forEach((notification, index) => {
      });
      return notifications;
    } catch (error) {
      console.error('❌ Error getting scheduled notifications:', error);
      return [];
    }
  }

  // Cancel all notifications
  async cancelAllNotifications(): Promise<void> {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
      // Clear the store
      Object.keys(notificationStore).forEach(key => delete notificationStore[key]);
    } catch (error) {
      console.error('❌ Error cancelling all notifications:', error);
    }
  }

  // Debug function to clear all notifications and start fresh
  async clearAllAndReschedule(appointments: Array<{
    id: string;
    title: string;
    start: Date;
    end: Date;
    employeeId: string;
    notificationId?: string;
  }>): Promise<void> {
    try {
      await this.cancelAllNotifications();
      await this.healNotifications(appointments);
    } catch (error) {
      console.error('❌ Error clearing and rescheduling notifications:', error);
    }
  }

  getPushToken(): string | null {
    return this.expoPushToken;
  }

  async persistPushTokenForUser(userId: string, stylistId?: string | null): Promise<boolean> {
    if (!userId) return false;
    if (!this.expoPushToken) {
      await this.initialize();
    }
    if (!this.expoPushToken) return false;

    const salonId = (stylistId || userId).trim();
    const token = this.expoPushToken;

    try {
      const { getFunctions, httpsCallable } = await import('../firebase');
      const register = httpsCallable<
        { expoPushToken: string; stylistId?: string },
        { ok?: boolean; salonId?: string }
      >(getFunctions(undefined, 'us-central1'), 'registerSalonPushToken');
      const result = await register({ expoPushToken: token, stylistId: salonId });
      const registeredSalonId = result.data?.salonId || salonId;
      return true;
    } catch (callableError) {
      console.warn('Callable registerSalonPushToken failed, falling back to client write:', callableError);
    }

    const payload = {
      expoPushToken: token,
      expoPushTokenUpdatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'users', userId), payload, { merge: true });

      if (salonId) {
        await setDoc(
          doc(db, 'salonPushTokens', salonId),
          {
            ...payload,
            [`tokens.${userId}`]: token,
            lastDeviceUserId: userId,
          },
          { merge: true }
        );

        await setDoc(doc(db, 'stylists', salonId), payload, { merge: true });
      }

      return true;
    } catch (error) {
      console.error('❌ Failed to persist push token:', error);
      return false;
    }
  }

  // Get available notification sounds (platform-specific)
  getAvailableSounds(): string[] {
    if (Platform.OS === 'ios') {
      return [
        'default',
        'bell',
        'chime',
        'glass',
        'horn',
        'note',
        'pop',
        'pulse',
        'sosumi',
        'submarine',
        'telegraph',
        'tink',
        'tri-tone',
        'anticipate',
        'bloom',
        'calypso',
        'choo',
        'descent',
        'fanfare',
        'ladder',
        'minuet',
        'news_flash',
        'noir',
        'sherwood_forest',
        'spell',
        'suspense',
        'swish',
        'swoosh',
        'typewriters',
        'update'
      ];
    } else {
      // Android sounds
      return [
        'default',
        'notification',
        'ringtone',
        'alarm'
      ];
    }
  }
} 