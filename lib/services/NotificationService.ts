import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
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

// Storage for notification IDs (in a real app, this would be in AsyncStorage or a database)
const notificationStore: Record<string, string> = {};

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
      console.log('=== INITIALIZING NOTIFICATIONS ===');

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
        console.log('Notification permissions not granted');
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
      }

      // Get push token only for remote notifications (not needed for local)
      if (Device.isDevice && Constants.appOwnership !== 'expo') {
        try {
          const token = await Notifications.getExpoPushTokenAsync();
          this.expoPushToken = token.data;
          console.log('Expo push token obtained:', this.expoPushToken);
        } catch (error) {
          console.log('Could not get push token (remote notifications disabled):', error);
          this.expoPushToken = null;
        }
      }

      console.log('✅ Notification service initialized successfully');
      console.log('=== END INITIALIZATION ===');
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
      console.log('=== SCHEDULING NOTIFICATION ===');
      console.log('Appointment details:', {
        id: appointment.id,
        title: appointment.title,
        start: appointment.start.toISOString(),
        end: appointment.end.toISOString()
      });

      // Cancel any existing notification for this appointment
      await this.cancelReminder(appointment.id);

      // Calculate notification time: 1 hour before appointment
      const appointmentTime = new Date(appointment.start);
      const notificationTime = new Date(appointmentTime.getTime() - (60 * 60 * 1000)); // 1 hour = 60 * 60 * 1000 ms
      
      const now = new Date();
      
      console.log('Time calculations:', {
        now: now.toISOString(),
        appointmentTime: appointmentTime.toISOString(),
        notificationTime: notificationTime.toISOString(),
        timeDifference: (notificationTime.getTime() - now.getTime()) / (1000 * 60) + ' minutes'
      });

      // If notification time is in the past, don't schedule it
      if (notificationTime <= now) {
        console.log('⚠️ Notification time is in the past, skipping notification');
        console.log(`Appointment time: ${appointmentTime.toISOString()}`);
        console.log(`Notification should have been at: ${notificationTime.toISOString()}`);
        console.log(`Current time: ${now.toISOString()}`);
        return null; // Don't schedule notification if it's already past
      }

      const finalNotificationTime = notificationTime;

      // Format time for display
      const appointmentTimeStr = appointmentTime.toLocaleTimeString('ar-SA', { 
        hour: '2-digit', 
        minute: '2-digit' 
      });

      // Schedule the notification (only once, no repeats)
      const notificationId = await Notifications.scheduleNotificationAsync({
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

      console.log(`✅ Notification scheduled successfully!`);
      console.log(`Notification ID: ${notificationId}`);
      console.log(`Will trigger at: ${finalNotificationTime.toISOString()}`);
      console.log('=== END SCHEDULING ===');
      
      return notificationId;
    } catch (error) {
      console.error('❌ Error scheduling notification:', error);
      return null;
    }
  }

  // Cancel reminder for a specific appointment
  async cancelReminder(appointmentId: string): Promise<void> {
    try {
      const notificationId = notificationStore[appointmentId];
      if (notificationId) {
        await Notifications.cancelScheduledNotificationAsync(notificationId);
        delete notificationStore[appointmentId];
        console.log(`Cancelled notification ${notificationId} for appointment ${appointmentId}`);
      }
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
  }>): Promise<void> {
    try {
      const now = dayjs().utc();
      const next48Hours = now.add(48, 'hour');

      const upcomingAppointments = appointments.filter(appointment => {
        const appointmentTime = dayjs(appointment.start).utc();
        return appointmentTime.isAfter(now) && appointmentTime.isBefore(next48Hours);
      });

      console.log(`Healing notifications for ${upcomingAppointments.length} upcoming appointments`);

      for (const appointment of upcomingAppointments) {
        // Only schedule if no notification ID exists (prevents duplicates)
        if (!appointment.notificationId) {
          console.log(`Scheduling notification for appointment without ID: ${appointment.id}`);
          await this.scheduleOneHourBefore(appointment);
        } else {
          console.log(`Skipping appointment with existing notification: ${appointment.id}`);
        }
      }
    } catch (error) {
      console.error('Error during healing pass:', error);
    }
  }

  // Send immediate test notification
  async sendImmediateNotification(title: string, body: string, data?: any, soundName: string = 'default'): Promise<string | null> {
    try {
      console.log('=== SENDING TEST NOTIFICATION ===');
      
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

      console.log(`✅ Test notification sent successfully: ${notificationId}`);
      console.log('=== END TEST NOTIFICATION ===');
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
      console.log(`📋 Found ${notifications.length} scheduled notifications:`);
      notifications.forEach((notification, index) => {
        console.log(`${index + 1}. ID: ${notification.identifier}`);
        console.log(`   Title: ${notification.content.title}`);
        console.log(`   Body: ${notification.content.body}`);
        console.log(`   Trigger: ${JSON.stringify(notification.trigger)}`);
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
      console.log('✅ Cancelled all notifications');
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
      console.log('🧹 Clearing all notifications and rescheduling...');
      await this.cancelAllNotifications();
      await this.healNotifications(appointments);
      console.log('✅ All notifications cleared and rescheduled');
    } catch (error) {
      console.error('❌ Error clearing and rescheduling notifications:', error);
    }
  }

  getPushToken(): string | null {
    return this.expoPushToken;
  }

  async persistPushTokenForUser(userId: string): Promise<void> {
    if (!userId) return;
    if (!this.expoPushToken) {
      await this.initialize();
    }
    if (!this.expoPushToken) return;
    await setDoc(
      doc(db, 'users', userId),
      {
        expoPushToken: this.expoPushToken,
        expoPushTokenUpdatedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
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