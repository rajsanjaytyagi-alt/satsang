import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { APP_NAME } from '@/constants/app';
import { toHourMinute } from '@/lib/reminderTime';

// The daily reminder is a local notification scheduled on this device: no
// server, no account needed, and nothing leaves the phone.

const REMINDER_ID = 'daily-reminder';

export type ReminderResult = 'scheduled' | 'denied' | 'unsupported';

/** Schedules (or reschedules) the daily reminder at the given time. */
export async function scheduleDailyReminder(minutesAfterMidnight: number): Promise<ReminderResult> {
  if (Platform.OS === 'web') return 'unsupported';
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return 'denied';
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('reminders', {
      name: 'Daily reminder',
      // eslint-disable-next-line import/namespace -- exported; the lint parser can't read expo-notifications 58's build
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  await Notifications.cancelScheduledNotificationAsync(REMINDER_ID).catch(() => {});
  const { hour, minute } = toHourMinute(minutesAfterMidnight);
  await Notifications.scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: { title: APP_NAME, body: 'Today’s verse is ready when you are.', data: { screen: 'today' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: 'reminders' },
  });
  return 'scheduled';
}

export async function cancelDailyReminder() {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(REMINDER_ID).catch(() => {});
}
