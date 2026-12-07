import { router } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Pressable, RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { radius, spacing } from '@/constants/theme';
import { fetchJournal } from '@/lib/data/journal';
import { createStyles, useTheme } from '@/lib/theme';
import { useScreenData } from '@/lib/useScreenData';
import { formatDay, formatTime, groupByDay } from '@/lib/when';
import type { JournalEntry } from '@/types/database';

export default function JournalScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const { data: entries, loading, refreshing, refresh } = useScreenData<JournalEntry[]>(fetchJournal, [], { realtime: ['journal_entries'] });
  const sections = groupByDay(entries, (e) => e.created_at).map((g) => ({
    title: formatDay(g.items[0].created_at),
    data: g.items,
  }));
  const write = () => router.push({ pathname: '/journal/[id]', params: { id: 'new' } });

  return (
    <Screen>
      <SectionList
        sections={sections}
        keyExtractor={(e) => e.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListHeaderComponent={
          <>
            <ScreenHeader line="journal" title="Journal" subtitle="Private to you. No one else can read it." />
            {entries.length > 0 && (
              <View style={styles.pad}>
                <Button title="New entry" icon="add" onPress={write} />
              </View>
            )}
          </>
        }
        renderSectionHeader={({ section }) => (
          <View style={styles.pad}>
            <SectionHeader title={section.title} />
          </View>
        )}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push({ pathname: '/journal/[id]', params: { id: item.id } })}
            accessibilityRole="button"
            accessibilityLabel={`Entry from ${formatDay(item.created_at)}: ${item.body.slice(0, 80)}`}
            style={({ pressed }) => [styles.entry, pressed && { backgroundColor: colors.surfaceMuted }]}>
            <View style={styles.entryTop}>
              <Text style={styles.time}>{formatTime(item.created_at)}</Text>
              {item.verse_ref ? <Text style={styles.verseTag}>On verse {item.verse_ref}</Text> : null}
            </View>
            <Text style={styles.body} numberOfLines={4}>
              {item.body}
            </Text>
          </Pressable>
        )}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator style={{ marginTop: spacing.xxxl }} color={colors.primary} />
          ) : (
            <EmptyState
              icon="book-outline"
              title="Start your journal"
              message="Write a thought, a prayer or something you’re grateful for. Only you can see it."
              actionLabel="Write your first entry"
              onAction={write}
            />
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
    entry: {
      marginHorizontal: spacing.lg,
      marginBottom: spacing.sm,
      padding: spacing.lg,
      gap: spacing.xs,
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      ...shadow.card,
    },
    entryTop: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
    time: { ...type.caption },
    verseTag: { ...type.caption, color: lines.journal.color },
    body: { ...type.body, lineHeight: 22 },
  })
);
