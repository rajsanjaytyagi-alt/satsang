import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { fonts, radius, spacing } from '@/constants/theme';
import { addJournalEntry, deleteJournalEntry, fetchJournal, updateJournalEntry } from '@/lib/data/journal';
import { confirm, showError } from '@/lib/dialog';
import { successFeedback } from '@/lib/haptics';
import { READING_SOURCE, findVerse } from '@/lib/readings';
import { createStyles, useTheme } from '@/lib/theme';
import { useScreenData } from '@/lib/useScreenData';
import { formatDay, formatTime } from '@/lib/when';
import type { JournalEntry } from '@/types/database';

const MAX = 10000;

/** Write a new entry (id "new", optionally on a verse) or edit an existing one. */
export default function JournalEntryScreen() {
  const styles = useStyles();
  const { colors, lines } = useTheme();
  const { id, verse: verseParam } = useLocalSearchParams<{ id: string; verse?: string }>();
  const isNew = id === 'new';
  const { data: existing, loading } = useScreenData<JournalEntry | null>(
    isNew ? null : async () => (await fetchJournal()).find((e) => e.id === id) ?? null,
    null
  );
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const body = draft ?? existing?.body ?? '';
  const verse = findVerse(isNew ? verseParam : existing?.verse_ref);

  async function save() {
    if (!body.trim()) return router.back();
    setSaving(true);
    try {
      if (isNew) await addJournalEntry(body, verse?.ref ?? null);
      else await updateJournalEntry(id, body);
      successFeedback();
      router.back();
    } catch (e) {
      showError(e, 'Couldn’t save your entry');
      setSaving(false);
    }
  }

  async function remove() {
    const ok = await confirm({ title: 'Delete this entry?', message: 'It can’t be undone.', confirmLabel: 'Delete', destructive: true });
    if (!ok) return;
    try {
      await deleteJournalEntry(id);
      router.back();
    } catch (e) {
      showError(e, 'Couldn’t delete the entry');
    }
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen
        options={{
          title: isNew ? 'New entry' : existing ? formatDay(existing.created_at) : 'Journal entry',
        }}
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {verse && (
          <View style={[styles.verse, { borderColor: lines.journal.soft }]}>
            <Text style={[styles.verseRef, { color: lines.today.color }]}>
              {READING_SOURCE.work} {verse.ref}
            </Text>
            <Text style={styles.verseText}>{verse.text}</Text>
          </View>
        )}
        {!isNew && existing && <Text style={styles.meta}>Written at {formatTime(existing.created_at)}</Text>}
        <TextInput
          value={body}
          onChangeText={setDraft}
          editable={isNew || (!loading && !!existing)}
          multiline
          autoFocus={isNew}
          maxLength={MAX}
          placeholder={verse ? 'What does this verse mean to you today?' : 'What’s on your mind?'}
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Journal entry"
          textAlignVertical="top"
          style={styles.input}
        />
        <Text style={styles.private}>Only you can see this.</Text>
      </ScrollView>
      <View style={styles.footer}>
        {!isNew && existing ? <Button title="Delete" variant="danger" icon="trash-outline" onPress={remove} /> : null}
        <View style={{ flex: 1 }}>
          <Button title="Save" onPress={save} loading={saving} fullWidth />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const useStyles = createStyles(({ colors, type }) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg, gap: spacing.md, maxWidth: 680, width: '100%', alignSelf: 'center', flexGrow: 1 },
    verse: { padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, gap: spacing.xs },
    verseRef: { ...type.overline },
    verseText: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 25, color: colors.text },
    meta: { ...type.caption },
    input: {
      ...type.body,
      fontSize: 17,
      lineHeight: 25,
      minHeight: 220,
      padding: spacing.lg,
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
    private: { ...type.caption, textAlign: 'center' },
    footer: {
      flexDirection: 'row',
      gap: spacing.md,
      padding: spacing.lg,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
      backgroundColor: colors.surface,
    },
  })
);
