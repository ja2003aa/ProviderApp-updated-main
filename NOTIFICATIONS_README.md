# Salon App Notifications

This document explains the notification system implemented in the salon calendar app.

## Features

### 1. Appointment Reminders
- **Automatic Scheduling**: When you create a new appointment, a notification is automatically scheduled for 1 hour before the appointment time.
- **Arabic Content**: Notifications are displayed in Arabic with appropriate titles and messages.
- **Event Data**: Each notification includes the appointment title, time, and employee information.

### 2. Notification Management
- **Automatic Cleanup**: When an appointment is deleted, its associated notification is automatically cancelled.
- **Permission Handling**: The app requests notification permissions on first launch.
- **Cross-Platform**: Works on both iOS and Android with appropriate channel configuration.

## How It Works

### Creating Appointments
1. Tap the "+" button to create a new appointment
2. Fill in the appointment details (title, employee, time, type, notes)
3. Tap "إضافة" (Add)
4. A notification is automatically scheduled for 1 hour before the appointment

### Testing Notifications
1. Tap the notification bell icon (🔔) in the header
2. This will send an immediate test notification
3. You should see a notification with title "اختبار الإشعارات" and message "هذا اختبار للإشعارات في التطبيق"

### Deleting Appointments
1. Tap on any appointment in the calendar
2. Tap "حذف" (Delete) in the popup
3. The appointment and its scheduled notification are both removed

## Technical Implementation

### Files
- `app/services/NotificationService.ts` - Core notification service
- `app/calendar.tsx` - Integration with calendar events
- `app.json` - Expo notification configuration

### Key Functions
- `scheduleAppointmentNotification()` - Schedules 1-hour reminder
- `cancelNotification()` - Cancels specific notification
- `sendImmediateNotification()` - Sends test notification
- `registerForPushNotificationsAsync()` - Sets up permissions

### Notification Content
- **Title**: "تذكير بالموعد" (Appointment Reminder)
- **Body**: "موعد [appointment title] بعد ساعة واحدة" (Appointment [title] in one hour)
- **Data**: Includes event ID, title, appointment time, and type

## Configuration

### Important Note About Expo Go
- **Local notifications work perfectly** in Expo Go (what we're using)
- **Remote push notifications** require a development build and won't work in Expo Go
- This implementation focuses on local notifications for appointment reminders

### Required Setup
1. Install dependencies: `npx expo install expo-notifications expo-device expo-constants`
2. Configure `app.json` with notification plugin
3. **Note**: This implementation uses local notifications only, which work perfectly in Expo Go
4. For remote push notifications, you'll need a development build and Expo project ID

### Permissions
- iOS: Automatically requests permission on first launch
- Android: Creates notification channel with high importance

## Future Enhancements

### Planned Features
1. **Customizable Reminder Times**: Allow users to set different reminder intervals (30 min, 2 hours, etc.)
2. **Multiple Reminders**: Send multiple notifications for important appointments
3. **Client Notifications**: Send notifications to clients about their appointments
4. **Remote Push Notifications**: Remote notifications for real-time updates (requires development build)
5. **Notification History**: View past notifications and their status

### Advanced Features
1. **Smart Reminders**: Adjust reminder times based on appointment type
2. **Employee Notifications**: Send specific notifications to assigned employees
3. **Calendar Integration**: Sync with external calendar apps
4. **Analytics**: Track notification engagement and effectiveness

## Troubleshooting

### Common Issues
1. **Notifications not appearing**: Check device notification settings
2. **Permission denied**: Reinstall app and grant permissions
3. **Wrong timing**: Verify device timezone settings
4. **Test button not working**: Check console for error messages

### Debug Information
- Check console logs for notification scheduling status
- Use `getScheduledNotifications()` to view all pending notifications
- Verify notification permissions with `getPermissionsAsync()`

## Testing

### Manual Testing
1. Create an appointment for 2 hours from now
2. Wait 1 hour and verify notification appears
3. Delete the appointment and verify notification is cancelled
4. Use test button to verify immediate notifications work

### Automated Testing
- Unit tests for notification scheduling logic
- Integration tests for calendar event creation/deletion
- E2E tests for notification delivery

## Security Considerations

- Notification data is stored locally on device
- No sensitive information is transmitted
- Permissions are requested explicitly
- Notifications can be disabled by user

## Performance

- Notifications are scheduled efficiently using native APIs
- Minimal memory footprint for notification tracking
- Automatic cleanup prevents notification buildup
- Efficient permission checking and handling 