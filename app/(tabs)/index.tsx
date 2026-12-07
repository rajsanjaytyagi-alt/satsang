import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { LOCALE } from '@/constants/app';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/AuthContext';
import { fetchAnnouncements } from '@/lib/data/announcements';
import { fetchEvents } from '@/lib/data/events';
import { usePreferences } from '@/lib/preferences';
import { READING_SOURCE, verseForDate } from '@/lib/readings';
import { formatMinutes } from '@/lib/reminderTime';
import { createStyles, useTheme } from '@/lib/theme';
import { useScreenData } from '@/lib/useScreenData';
import { formatDay, formatTime, greeting } from '@/lib/when';
import type { Announcement, CommunityEvent } from '@/types/database';

type Glance = { event: CommunityEvent | null; notice: Announcement | null };

export default function TodayScreen() {
  const styles = useStyles();
  const { colors, lines } = useTheme();
  const { profile, current } = useAuth();
  const prefs = usePreferences();
  // Read once per visit; the verse changes at local midnight.
  const [now] = useState(() => new Date());
  const verse = verseForDate(now);
  const firstName = (profile?.display_name ?? '').trim().split(/\s+/)[0];

  const communityId = current?.community.id ?? null;
  const { data: glance, refreshing, refresh } = useScreenData<Glance>(
    communityId
      ? async () => {
          const [events, notices] = await Promise.all([fetchEvents(communityId, new Date().toISOString()), fetchAnnouncements(communityId)]);
          return { event: events[0] ?? null, notice: notices.find((n) => !n.pinned) ?? notices[0] ?? null };
        }
      : null,
    { event: null, notice: null },
    { realtime: ['events', 'announcements'], key: communityId ?? '' }
  );

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
        <ScreenHeader
          line="today"
          title={firstName ? `${greeting(now)}, ${firstName}` : greeting(now)}
          subtitle={now.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' })}
        />
        <View style={styles.body}>
          <Card style={styles.verseCard}>
            <Text style={[styles.overline, { color: lines.today.color }]}>
              Verse of the day · {READING_SOURCE.work} {verse.ref}
            </Text>
            <Text style={styles.verse} accessibilityRole="text">
              {verse.text}
            </Text>
            <Text style={styles.attribution}>
              Translated by {READING_SOURCE.translator} ({READING_SOURCE.year}), public domain
            </Text>
            <Button
              title="Reflect in your journal"
              icon="create-outline"
              onPress={() => router.push({ pathname: '/journal/[id]', params: { id: 'new', verse: verse.ref } })}
            />
          </Card>

          <Pressable
            onPress={() => router.push('/settings/notifications')}
            accessibilityRole="button"
            accessibilityLabel={prefs.reminderOn ? `Daily reminder at ${formatMinutes(prefs.reminderAt)}. Change` : 'Set a daily reminder'}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
            <View style={[styles.tile, { backgroundColor: colors.accentSoft }]}>
              <Ionicons name={prefs.reminderOn ? 'alarm' : 'alarm-outline'} size={18} color={colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{prefs.reminderOn ? `Daily reminder at ${formatMinutes(prefs.reminderAt)}` : 'Set a daily reminder'}</Text>
              <Text style={styles.rowDetail}>{prefs.reminderOn ? 'Change the time or turn it off' : 'A gentle nudge at a time you choose'}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textSubtle} />
          </Pressable>

          {current ? (
            <>
              <SectionHeader title={current.community.name} />
              <View style={styles.glance}>
                <GlanceRow
                  icon="calendar"
                  tint={lines.events}
                  title={glance.event ? glance.event.title : 'No upcoming events'}
                  detail={glance.event ? `${formatDay(glance.event.starts_at, now)}, ${formatTime(glance.event.starts_at)}` : 'Leaders add events on the Events tab'}
                  onPress={() => router.navigate('/events')}
                />
                <GlanceRow
                  icon="megaphone"
                  tint={lines.community}
                  title={glance.notice ? glance.notice.title : 'No announcements yet'}
                  detail={glance.notice ? (glance.notice.author_name ?? 'Announcement') : 'Notices from leaders show here'}
                  onPress={() => router.navigate('/community')}
                  last
                />
              </View>
            </>
          ) : (
            <Card style={styles.invite}>
              <Text style={styles.rowTitle}>Gather with others</Text>
              <Text style={styles.rowDetail}>
                Join your satsang group or mandir to see its events and notices, and share prayer requests. Your journal stays
                private either way.
              </Text>
              <Button title="Join or start a community" variant="secondary" icon="people-outline" onPress={() => router.push('/community/join')} />
            </Card>
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

function GlanceRow({
  icon,
  tint,
  title,
  detail,
  onPress,
  last,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  tint: { color: string; soft: string };
  title: string;
  detail: string;
  onPress: () => void;
  last?: boolean;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
      style={({ pressed }) => [styles.glanceRow, !last && styles.rule, pressed && styles.pressed]}>
      <View style={[styles.tile, { backgroundColor: tint.soft }]}>
        <Ionicons name={icon} size={18} color={tint.color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.rowDetail} numberOfLines={1}>
          {detail}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textSubtle} />
    </Pressable>
  );
}

const useStyles = createStyles(({ colors, type, shadow }) =>
  StyleSheet.create({
    content: { paddingBottom: spacing.xxxl },
    body: { paddingHorizontal: spacing.lg, gap: spacing.md, maxWidth: 680, width: '100%', alignSelf: 'center' },
    verseCard: { gap: spacing.md, padding: spacing.xl },
    overline: { ...type.overline },
    verse: { fontFamily: fonts.medium, fontSize: 21, lineHeight: 31, color: colors.text },
    attribution: { ...type.caption },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      padding: spacing.md,
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      ...shadow.card,
    },
    pressed: { opacity: 0.85 },
    tile: { width: 36, height: 36, borderRadius: radius.sm + 2, alignItems: 'center', justifyContent: 'center' },
    rowTitle: { ...type.bodyStrong },
    rowDetail: { ...type.small, lineHeight: 19 },
    glance: {
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      overflow: 'hidden',
      ...shadow.card,
    },
    glanceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, minHeight: 64 },
    rule: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    invite: { gap: spacing.sm, marginTop: spacing.md },
  })
);
