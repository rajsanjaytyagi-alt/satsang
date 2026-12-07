import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SettingsGroup, SettingsRow, SettingsToggle } from '@/components/settings/SettingsList';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/AuthContext';
import { showError } from '@/lib/dialog';
import { tapFeedback } from '@/lib/haptics';
import { setPreference, usePreferences } from '@/lib/preferences';
import { fetchPushSettings, registerForPush, setPushSetting, usePushStatus, type PushKind } from '@/lib/push';
import { cancelDailyReminder, scheduleDailyReminder, type ReminderResult } from '@/lib/reminders';
import { formatMinutes, REMINDER_CHOICES } from '@/lib/reminderTime';
import { createStyles } from '@/lib/theme';
import { useScreenData } from '@/lib/useScreenData';

const KINDS: { kind: PushKind; title: string; detail: string; icon: 'megaphone-outline' | 'calendar-outline' | 'heart-outline' }[] = [
  { kind: 'notify_announcements', title: 'Announcements', detail: 'When a leader posts a notice', icon: 'megaphone-outline' },
  { kind: 'notify_events', title: 'Events', detail: 'New events in your community', icon: 'calendar-outline' },
  { kind: 'notify_requests', title: 'Prayer requests', detail: 'New requests you can see', icon: 'heart-outline' },
];

export default function NotificationsScreen() {
  const styles = useStyles();
  const prefs = usePreferences();
  const status = usePushStatus();
  const { isDemo, memberships } = useAuth();
  const { data: settings, setData } = useScreenData(() => fetchPushSettings(), null, { key: status });
  const [retrying, setRetrying] = useState(false);
  const [reminderProblem, setReminderProblem] = useState<ReminderResult | null>(null);

  async function applyReminder(on: boolean, at: number) {
    setPreference('reminderOn', on);
    setPreference('reminderAt', at);
    setReminderProblem(null);
    try {
      if (!on) return await cancelDailyReminder();
      const result = await scheduleDailyReminder(at);
      if (result !== 'scheduled') {
        setReminderProblem(result);
        if (result === 'denied') setPreference('reminderOn', false);
      }
    } catch (e) {
      showError(e, 'Couldn’t set the reminder');
    }
  }

  async function toggle(kind: PushKind, value: boolean) {
    setData((s) => (s ? { ...s, [kind]: value } : s));
    try {
      await setPushSetting(kind, value);
    } catch (e) {
      setData((s) => (s ? { ...s, [kind]: !value } : s));
      showError(e, 'Couldn’t save that');
    }
  }

  const reminderFooter =
    reminderProblem === 'denied'
      ? 'Notifications are turned off for this app in your phone’s settings.'
      : reminderProblem === 'unsupported'
        ? 'Reminders need the app on a phone or tablet. Your choice is saved for when you open it there.'
        : 'Set on this device only. Nothing is sent to us.';

  const pushFooter = isDemo
    ? 'Community notifications work once you sign in and join a real community.'
    : memberships.length === 0
      ? 'Join a community to get its announcements, events and requests.'
      : status === 'denied'
        ? 'Notifications are turned off for this app in your phone’s settings.'
        : status === 'unsupported'
          ? 'Push notifications need the app on a real phone.'
          : status === 'error'
            ? 'Couldn’t switch on push notifications. Check your connection and try again.'
            : 'These arrive even when the app is closed.';

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <SettingsGroup title="Daily reminder" footer={reminderFooter}>
        <SettingsToggle
          icon="sunny-outline"
          title="Remind me each day"
          detail={prefs.reminderOn ? `At ${formatMinutes(prefs.reminderAt)}` : 'A gentle nudge to read today’s verse'}
          value={prefs.reminderOn}
          onChange={(v) => applyReminder(v, prefs.reminderAt)}
          last={!prefs.reminderOn && reminderProblem !== 'denied'}
        />
        {prefs.reminderOn && (
          <View style={styles.times} accessibilityRole="radiogroup" accessibilityLabel="Reminder time">
            {REMINDER_CHOICES.map((m) => {
              const active = m === prefs.reminderAt;
              return (
                <Pressable
                  key={m}
                  accessibilityRole="radio"
                  aria-checked={active}
                  accessibilityLabel={formatMinutes(m)}
                  hitSlop={4}
                  onPress={() => {
                    tapFeedback();
                    applyReminder(true, m);
                  }}
                  style={[styles.time, active && styles.timeActive]}>
                  <Text style={[styles.timeText, active && styles.timeTextActive]}>{formatMinutes(m)}</Text>
                </Pressable>
              );
            })}
          </View>
        )}
        {reminderProblem === 'denied' ? (
          <SettingsRow icon="settings-outline" title="Open phone settings" onPress={() => Linking.openSettings()} external last />
        ) : null}
      </SettingsGroup>

      <SettingsGroup title="Community" footer={pushFooter}>
        {status === 'enabled' && settings
          ? KINDS.map((k, i) => (
              <SettingsToggle
                key={k.kind}
                icon={k.icon}
                title={k.title}
                detail={k.detail}
                value={settings[k.kind]}
                onChange={(v) => toggle(k.kind, v)}
                last={i === KINDS.length - 1}
              />
            ))
          : null}
        {status === 'denied' ? (
          <SettingsRow icon="settings-outline" title="Open phone settings" onPress={() => Linking.openSettings()} external last />
        ) : null}
        {status === 'error' ? (
          <SettingsRow
            icon="refresh"
            title={retrying ? 'Trying…' : 'Try again'}
            onPress={async () => {
              setRetrying(true);
              await registerForPush();
              setRetrying(false);
            }}
            last
          />
        ) : null}
      </SettingsGroup>

      <SettingsGroup title="On this device">
        <SettingsToggle
          icon="phone-portrait-outline"
          title="Vibration"
          detail="A light buzz when you save or send something"
          value={prefs.haptics}
          onChange={(v) => setPreference('haptics', v)}
          last
        />
      </SettingsGroup>
    </ScrollView>
  );
}

const useStyles = createStyles(({ colors }) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg, paddingBottom: spacing.xxxl, gap: spacing.xl, maxWidth: 680, width: '100%', alignSelf: 'center' },
    times: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, padding: spacing.md, paddingTop: spacing.xs },
    time: {
      minHeight: 36,
      paddingHorizontal: spacing.md,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    timeActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    timeText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text, fontVariant: ['tabular-nums'] },
    timeTextActive: { color: colors.textOnPrimary },
  })
);
