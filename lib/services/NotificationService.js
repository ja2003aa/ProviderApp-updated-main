"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationService = void 0;
const Notifications = __importStar(require("expo-notifications"));
const Device = __importStar(require("expo-device"));
const expo_constants_1 = __importDefault(require("expo-constants"));
const react_native_1 = require("react-native");
const firestore_1 = require("firebase/firestore");
const firebase_1 = require("../firebase");
const dayjs_1 = __importDefault(require("dayjs"));
const utc_1 = __importDefault(require("dayjs/plugin/utc"));
const timezone_1 = __importDefault(require("dayjs/plugin/timezone"));
// Configure dayjs plugins
dayjs_1.default.extend(utc_1.default);
dayjs_1.default.extend(timezone_1.default);
// Constants
const SAUDI_TZ = 'Asia/Riyadh';
const REMINDER_CHANNEL_ID = 'reminders';
// Storage for notification IDs (in a real app, this would be in AsyncStorage or a database)
const notificationStore = {};
class NotificationService {
    static instance;
    expoPushToken = null;
    constructor() { }
    static getInstance() {
        if (!NotificationService.instance) {
            NotificationService.instance = new NotificationService();
        }
        return NotificationService.instance;
    }
    // Initialize notifications with proper setup
    async initialize() {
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
            if (react_native_1.Platform.OS === 'android') {
                await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
                    name: 'Reminders',
                    importance: Notifications.AndroidImportance.HIGH,
                    vibrationPattern: [0, 250, 250, 250],
                    lightColor: '#FF231F7C',
                    sound: 'default',
                });
            }
            // Get push token only for remote notifications (not needed for local)
            if (Device.isDevice && expo_constants_1.default.appOwnership !== 'expo') {
                try {
                    const token = await Notifications.getExpoPushTokenAsync();
                    this.expoPushToken = token.data;
                    console.log('Expo push token obtained:', this.expoPushToken);
                }
                catch (error) {
                    console.log('Could not get push token (remote notifications disabled):', error);
                    this.expoPushToken = null;
                }
            }
            console.log('✅ Notification service initialized successfully');
            console.log('=== END INITIALIZATION ===');
            return 'notifications-enabled';
        }
        catch (error) {
            console.error('❌ Error initializing notifications:', error);
            return null;
        }
    }
    // Schedule a notification for exactly 1 hour before appointment
    async scheduleOneHourBefore(appointment, soundName = 'default') {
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
                ...(react_native_1.Platform.OS === 'android' && { channelId: REMINDER_CHANNEL_ID }),
            });
            // Store the notification ID for later cancellation
            notificationStore[appointment.id] = notificationId;
            console.log(`✅ Notification scheduled successfully!`);
            console.log(`Notification ID: ${notificationId}`);
            console.log(`Will trigger at: ${finalNotificationTime.toISOString()}`);
            console.log('=== END SCHEDULING ===');
            return notificationId;
        }
        catch (error) {
            console.error('❌ Error scheduling notification:', error);
            return null;
        }
    }
    // Cancel reminder for a specific appointment
    async cancelReminder(appointmentId) {
        try {
            const notificationId = notificationStore[appointmentId];
            if (notificationId) {
                await Notifications.cancelScheduledNotificationAsync(notificationId);
                delete notificationStore[appointmentId];
                console.log(`Cancelled notification ${notificationId} for appointment ${appointmentId}`);
            }
        }
        catch (error) {
            console.error('Error cancelling notification:', error);
        }
    }
    // Healing pass: Re-schedule notifications for upcoming appointments
    async healNotifications(appointments) {
        try {
            const now = (0, dayjs_1.default)().utc();
            const next48Hours = now.add(48, 'hour');
            const upcomingAppointments = appointments.filter(appointment => {
                const appointmentTime = (0, dayjs_1.default)(appointment.start).utc();
                return appointmentTime.isAfter(now) && appointmentTime.isBefore(next48Hours);
            });
            console.log(`Healing notifications for ${upcomingAppointments.length} upcoming appointments`);
            for (const appointment of upcomingAppointments) {
                // Only schedule if no notification ID exists (prevents duplicates)
                if (!appointment.notificationId) {
                    console.log(`Scheduling notification for appointment without ID: ${appointment.id}`);
                    await this.scheduleOneHourBefore(appointment);
                }
                else {
                    console.log(`Skipping appointment with existing notification: ${appointment.id}`);
                }
            }
        }
        catch (error) {
            console.error('Error during healing pass:', error);
        }
    }
    // Send immediate test notification
    async sendImmediateNotification(title, body, data, soundName = 'default') {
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
                ...(react_native_1.Platform.OS === 'android' && { channelId: REMINDER_CHANNEL_ID }),
            });
            console.log(`✅ Test notification sent successfully: ${notificationId}`);
            console.log('=== END TEST NOTIFICATION ===');
            return notificationId;
        }
        catch (error) {
            console.error('❌ Error sending test notification:', error);
            return null;
        }
    }
    // Get all scheduled notifications
    async getScheduledNotifications() {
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
        }
        catch (error) {
            console.error('❌ Error getting scheduled notifications:', error);
            return [];
        }
    }
    // Cancel all notifications
    async cancelAllNotifications() {
        try {
            await Notifications.cancelAllScheduledNotificationsAsync();
            // Clear the store
            Object.keys(notificationStore).forEach(key => delete notificationStore[key]);
            console.log('✅ Cancelled all notifications');
        }
        catch (error) {
            console.error('❌ Error cancelling all notifications:', error);
        }
    }
    // Debug function to clear all notifications and start fresh
    async clearAllAndReschedule(appointments) {
        try {
            console.log('🧹 Clearing all notifications and rescheduling...');
            await this.cancelAllNotifications();
            await this.healNotifications(appointments);
            console.log('✅ All notifications cleared and rescheduled');
        }
        catch (error) {
            console.error('❌ Error clearing and rescheduling notifications:', error);
        }
    }
    getPushToken() {
        return this.expoPushToken;
    }
    async persistPushTokenForUser(userId) {
        if (!userId)
            return;
        if (!this.expoPushToken) {
            await this.initialize();
        }
        if (!this.expoPushToken)
            return;
        await (0, firestore_1.setDoc)((0, firestore_1.doc)(firebase_1.db, 'users', userId), {
            expoPushToken: this.expoPushToken,
            expoPushTokenUpdatedAt: (0, firestore_1.serverTimestamp)(),
            updatedAt: (0, firestore_1.serverTimestamp)(),
        }, { merge: true });
    }
    // Get available notification sounds (platform-specific)
    getAvailableSounds() {
        if (react_native_1.Platform.OS === 'ios') {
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
        }
        else {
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
exports.NotificationService = NotificationService;
