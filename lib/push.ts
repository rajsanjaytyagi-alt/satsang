import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { isDemoMode } from '@/lib/demo/mode';
import { supabase } from '@/lib/supabase';
import type { PushToken } from '@/types/database';

// Push notifications from a community: new announcements, events and prayer
// requests. The database decides who gets what; this file registers the
// device and handles taps. Daily reading reminders are local and live in
// lib/reminders.ts instead.

export type PushStatus =
  | 'unknown'
  | 'enabled'
  | 'denied' // the person said no in iOS/Android settings
  | 'unsupported' // simulator, web, or demo mode
  | 'error';

export type PushKind = 'notify_announcements' | 'notify_events' | 'notify_requests';

let status: PushStatus = 'unknown';
let token: string | null = null;
const listeners = new Set<() => void>();
const set = (s: PushStatus, t: string | null = token) => {
  status = s;
  token = t;
  listeners.forEach((l) => l());
};

export function usePushStatus() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status,
    () => status
  );
}

export const currentPushToken = () => token;

// Show notifications while the app is open too.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Asks permission (once) and registers this device for the signed-in person. */
export async function registerForPush(): Promise<PushStatus> {
  if (isDemoMode() || Platform.OS === 'web' || !Device.isDevice) {
    set('unsupported');
    return status;
  }
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Community',
        // eslint-disable-next-line import/namespace -- exported; the lint parser can't read expo-notifications 58's build
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    let { status: permission } = await Notifications.getPermissionsAsync();
    if (permission !== 'granted') {
      permission = (await Notifications.requestPermissionsAsync()).status;
    }
    if (permission !== 'granted') {
      set('denied', null);
      return status;
    }
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    const { data } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    const { error } = await supabase.rpc('register_push_token', { device_token: data, device_platform: Platform.OS });
    if (error) throw error;
    set('enabled', data);
  } catch {
    set('error', null);
  }
  return status;
}

/** Stops this device getting notifications (on sign-out). */
export async function unregisterPush() {
  if (token) await supabase.from('push_tokens').delete().eq('token', token);
  set('unknown', null);
}

export async function fetchPushSettings(): Promise<PushToken | null> {
  if (!token) return null;
  const { data } = await supabase.from('push_tokens').select('*').eq('token', token).maybeSingle();
  return data;
}

export async function setPushSetting(kind: PushKind, value: boolean) {
  if (!token) return;
  const patch: Partial<PushToken> = { [kind]: value };
  const { error } = await supabase.from('push_tokens').update(patch).eq('token', token);
  if (error) throw error;
}

const SCREENS: Record<string, string> = {
  announcements: '/community',
  requests: '/community',
  events: '/events',
  today: '/',
};

/** Registers after sign-in and opens the right screen when a notification is tapped. */
export function usePushNotifications(signedIn: boolean) {
  useEffect(() => {
    if (!signedIn) return;
    registerForPush();
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const screen = response.notification.request.content.data?.screen;
      const href = typeof screen === 'string' ? SCREENS[screen] : undefined;
      if (href) router.navigate(href as never);
    });
    return () => sub.remove();
  }, [signedIn]);
}
