import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { LOCALE } from '@/constants/app';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/AuthContext';
import { fetchEvents } from '@/lib/data/events';
import { createStyles, useTheme } from '@/lib/theme';
import { useScreenData } from '@/lib/useScreenData';
import { formatDay, formatTime, groupByDay } from '@/lib/when';
import type { CommunityEvent } from '@/types/database';

export default function EventsScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const { current } = useAuth();
  // Start of today, fixed for this visit, so today's earlier events still show.
  const [from] = useState(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  });
  const communityId = current?.community.id ?? null;
  const { data: events, loading, refreshing, refresh } = useScreenData<CommunityEvent[]>(
    communityId ? () => fetchEvents(communityId, from) : null,
    [],
    { realtime: ['events'], key: communityId ?? '' }
  );
  const sections = groupByDay(events, (e) => e.starts_at).map((g) => ({ title: formatDay(g.items[0].starts_at), data: g.items }));

  if (!current) {
    return (
      <Screen>
        <ScreenHeader line="events" title="Events" />
        <EmptyState
          icon="calendar-outline"
          title="Your community’s calendar"
          message="Join a community to see its satsangs, study circles and festivals here."
          actionLabel="Join or start a community"
          onAction={() => router.push('/community/join')}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <SectionList
        sections={sections}
        keyExtractor={(e) => e.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListHeaderComponent={<ScreenHeader line="events" title="Events" subtitle={current.community.name} />}
        renderSectionHeader={({ section }) => (
          <View style={styles.pad}>
            <SectionHeader title={section.title} />
          </View>
        )}
        renderItem={({ item }) => {
          const d = new Date(item.starts_at);
          return (
            <View style={styles.event} accessible accessibilityLabel={`${item.title}, ${formatDay(item.starts_at)} at ${formatTime(item.starts_at)}${item.location ? `, ${item.location}` : ''}`}>
              <View style={styles.date}>
                <Text style={styles.dateDay}>{d.getDate()}</Text>
                <Text style={styles.dateMonth}>{d.toLocaleDateString(LOCALE, { month: 'short' })}</Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.title}>{item.title}</Text>
                <Text style={styles.meta}>
                  {formatTime(item.starts_at)}
                  {item.ends_at ? ` to ${formatTime(item.ends_at)}` : ''}
                  {item.location ? ` · ${item.location}` : ''}
                </Text>
                {item.details ? <Text style={styles.details}>{item.details}</Text> : null}
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator style={{ marginTop: spacing.xxxl }} color={colors.primary} />
          ) : (
            <EmptyState icon="calendar-outline" title="Nothing coming up" message="Events your leaders add will show here." />
          )
        }
      />
    </Screen>
  );
}

const useStyles = createStyles(({ colors, type, shadow, lines }) =>
  StyleSheet.create({
    content: { paddingBottom: spacing.xxxl, maxWidth: 680, width: '100%', alignSelf: 'center' },
    pad: { paddingHorizontal: spacing.lg },
    event: {
      flexDirection: 'row',
      gap: spacing.md,
      marginHorizontal: spacing.lg,
      marginBottom: spacing.sm,
      padding: spacing.lg,
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      ...shadow.card,
    },
    date: { width: 48, height: 52, borderRadius: radius.md, backgroundColor: lines.events.soft, alignItems: 'center', justifyContent: 'center' },
    dateDay: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 24, color: lines.events.color },
    dateMonth: { fontFamily: fonts.semibold, fontSize: 12, color: lines.events.color },
    title: { ...type.subheading },
    meta: { ...type.small, fontVariant: ['tabular-nums'] },
    details: { ...type.small, color: colors.text, marginTop: spacing.xs, lineHeight: 19 },
  })
);
