import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { Pill } from '@/components/ui/Pill';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/AuthContext';
import { addToCalendar } from '@/lib/addToCalendar';
import { deleteEvent, fetchEvents, fetchRsvpList, setRsvp, type EventItem, type RsvpPerson } from '@/lib/data/events';
import { fetchSegments } from '@/lib/data/orgs';
import { confirm, showError } from '@/lib/dialog';
import { successFeedback, tapFeedback } from '@/lib/haptics';
import { useTranslation } from '@/lib/i18n';
import { usePermission } from '@/lib/permissions';
import { createStyles, useTheme } from '@/lib/theme';
import { useScreenData } from '@/lib/useScreenData';
import { formatDay, formatTime } from '@/lib/when';
import type { RsvpStatus } from '@/types/database';

type Data = { event: EventItem | null; groups: string[]; people: RsvpPerson[] };
const MAX_PARTY = 20;

export default function EventScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { current } = useAuth();
  const canManage = usePermission('manageEvents');
  const orgId = current?.org.id ?? null;
  // Look back a day so an event that's just finished still opens.
  const [now] = useState(() => Date.now());
  const [from] = useState(() => new Date(now - 86_400_000).toISOString());
  const { data, loading, reload } = useScreenData<Data>(
    orgId
      ? async () => {
          const [events, segments] = await Promise.all([fetchEvents(orgId, from), fetchSegments(orgId)]);
          const event = events.find((e) => e.id === id) ?? null;
          const people = event && canManage && event.rsvp_enabled ? await fetchRsvpList(event.id) : [];
          const names = new Map(segments.map((s) => [s.id, s.name]));
          return { event, groups: event ? event.segment_ids.map((s) => names.get(s)).filter((n): n is string => !!n) : [], people };
        }
      : null,
    { event: null, groups: [], people: [] },
    { realtime: ['events'], key: `${orgId}:${id}` }
  );
  // Your head count while you change it; null means "as saved".
  const [party, setParty] = useState<{ adults: number; children: number } | null>(null);
  const [busy, setBusy] = useState<RsvpStatus | 'count' | null>(null);

  if (loading) return <ActivityIndicator style={{ marginTop: spacing.xxxl }} color={colors.primary} />;
  const e = data.event;
  if (!e) return <EmptyState icon="calendar-outline" title={t('events.screenTitle')} message={t('events.notFound')} />;

  const adults = party?.adults ?? (e.my_status === 'going' ? e.my_adults : 1);
  const children = party?.children ?? (e.my_status === 'going' ? e.my_children : 0);
  const finished = new Date(e.ends_at ?? e.starts_at).getTime() < now;
  const mineNow = e.my_status === 'going' ? e.my_adults + e.my_children : 0;
  const spotsLeft = e.capacity ? Math.max(0, e.capacity - e.going_people) : null;
  // Room for you counts the places you already hold.
  const roomForMe = spotsLeft === null ? MAX_PARTY * 2 : spotsLeft + mineNow;
  const countChanged = e.my_status === 'going' && (adults !== e.my_adults || children !== e.my_children);
  const time = e.ends_at ? t('events.timeRange', { start: formatTime(e.starts_at), end: formatTime(e.ends_at) }) : formatTime(e.starts_at);

  async function answer(status: RsvpStatus) {
    setBusy(status === e!.my_status && status === 'going' ? 'count' : status);
    tapFeedback();
    try {
      await setRsvp(e!.id, status, status === 'going' ? adults : 0, status === 'going' ? children : 0);
      successFeedback();
      setParty(null);
      await reload();
    } catch (err) {
      showError(err, t('events.rsvpFailed'));
    } finally {
      setBusy(null);
    }
  }

  async function remove(andFollowing: boolean) {
    const ok = await confirm({
      title: andFollowing ? t('events.removeSeriesTitle') : t('events.removeTitle'),
      message: t('events.removeMessage'),
      confirmLabel: t('common.remove'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteEvent(e!.id, andFollowing);
      router.back();
    } catch (err) {
      showError(err, t('events.removeFailed'));
    }
  }

  async function calendar() {
    try {
      await addToCalendar(
        { id: e!.id, title: e!.title, startsAt: e!.starts_at, endsAt: e!.ends_at, location: e!.location, details: e!.details, orgName: current?.org.name },
        t('events.addToCalendar')
      );
    } catch (err) {
      showError(err, t('events.calendarFailed'));
    }
  }

  const choices: { status: RsvpStatus; label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
    { status: 'going', label: t('events.going'), icon: 'checkmark-circle' },
    { status: 'maybe', label: t('events.maybe'), icon: 'help-circle' },
    { status: 'no', label: t('events.cantGo'), icon: 'close-circle' },
  ];

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.head}>
        <Text style={styles.title} accessibilityRole="header">
          {e.title}
        </Text>
        {(data.groups.length > 0 || e.series_id) && (
          <View style={styles.pills}>
            {data.groups.length > 0 && <Pill label={t('events.forGroups', { groups: data.groups.join(', ') })} tone="accent" />}
            {e.series_id && <Pill label={t('events.repeats')} />}
          </View>
        )}
      </View>

      <View style={styles.card}>
        <Row icon="calendar-outline" label={t('events.when')} value={`${formatDay(e.starts_at)}, ${time}`} />
        {e.location ? <Row icon="location-outline" label={t('events.where')} value={e.location} /> : null}
        {e.details ? <Text style={styles.details}>{e.details}</Text> : null}
        <Button title={t('events.addToCalendar')} icon="calendar" variant="secondary" onPress={calendar} />
      </View>

      {e.rsvp_enabled && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('events.areYouComing')}</Text>
          {finished ? (
            <Text style={styles.note}>{t('events.finished')}</Text>
          ) : (
            <>
              <View style={styles.choices} accessibilityRole="radiogroup">
                {choices.map((c) => {
                  const active = e.my_status === c.status;
                  const blocked = c.status === 'going' && !active && roomForMe < 1;
                  return (
                    <Pressable
                      key={c.status}
                      onPress={() => answer(c.status)}
                      disabled={!!busy || blocked}
                      accessibilityRole="radio"
                      aria-checked={active}
                      aria-disabled={blocked}
                      style={({ pressed }) => [styles.choice, active && styles.choiceActive, (pressed || blocked) && { opacity: 0.6 }]}>
                      {busy === c.status ? (
                        <ActivityIndicator size="small" color={active ? colors.textOnPrimary : colors.primary} />
                      ) : (
                        <Ionicons name={c.icon} size={20} color={active ? colors.textOnPrimary : colors.primary} />
                      )}
                      <Text style={[styles.choiceText, active && styles.choiceTextActive]}>{c.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {spotsLeft === 0 && e.my_status !== 'going' && <Text style={styles.note}>{t('events.fullMessage')}</Text>}

              {(e.my_status === 'going' || e.my_status === null) && roomForMe > 0 && (
                <View style={styles.party}>
                  <Stepper
                    label={t('events.adults')}
                    value={adults}
                    min={children > 0 ? 0 : 1}
                    max={Math.min(MAX_PARTY, roomForMe - children)}
                    onChange={(v) => setParty({ adults: v, children })}
                  />
                  <Stepper
                    label={t('events.children')}
                    value={children}
                    min={adults > 0 ? 0 : 1}
                    max={Math.min(MAX_PARTY, roomForMe - adults)}
                    onChange={(v) => setParty({ adults, children: v })}
                  />
                </View>
              )}
              {countChanged && <Button title={t('events.saveCount')} onPress={() => answer('going')} loading={busy === 'count'} />}
            </>
          )}
          <View style={styles.totals}>
            <Text style={styles.total}>{t('events.summary', { people: e.going_people, count: e.going_households })}</Text>
            {e.maybe_households > 0 && <Text style={styles.note}>{t('events.summaryMaybe', { count: e.maybe_households })}</Text>}
            {spotsLeft !== null && spotsLeft > 0 && <Text style={styles.note}>{t('events.spotsLeft', { count: spotsLeft })}</Text>}
          </View>
        </View>
      )}

      {canManage && e.rsvp_enabled && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('events.whoComing')}</Text>
          {data.people.length === 0 ? (
            <Text style={styles.note}>{t('events.whoComingEmpty')}</Text>
          ) : (
            data.people.map((p, i) => (
              <View key={i} style={styles.person}>
                <Text style={styles.personName}>{p.display_name}</Text>
                <Text style={styles.personMeta}>
                  {p.status === 'going' ? [t('events.adultCount', { count: p.adults }), p.children ? t('events.childCount', { count: p.children }) : null].filter(Boolean).join(', ') : p.status === 'maybe' ? t('events.maybe') : t('events.cantGo')}
                </Text>
              </View>
            ))
          )}
          <Text style={styles.note}>{t('events.leaderOnly')}</Text>
        </View>
      )}

      {canManage && (
        <View style={styles.danger}>
          <Button title={t('events.remove')} variant="ghost" icon="trash-outline" onPress={() => remove(false)} />
          {e.series_id && <Button title={t('events.removeSeries')} variant="ghost" onPress={() => remove(true)} />}
        </View>
      )}
    </ScrollView>
  );
}

function Row({ icon, label, value }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; value: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}: ${value}`}>
      <Ionicons name={icon} size={20} color={colors.primary} />
      <Text style={styles.rowText}>{value}</Text>
    </View>
  );
}

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const what = label.toLowerCase();
  return (
    <View style={styles.stepper}>
      <Text style={styles.stepLabel}>{label}</Text>
      <View style={styles.stepControls}>
        <IconButton icon="remove" size={20} accessibilityLabel={t('events.fewer', { what })} onPress={() => onChange(value - 1)} disabled={value <= min} />
        <Text style={styles.stepValue} accessibilityLiveRegion="polite" accessibilityLabel={`${label}: ${value}`}>
          {value}
        </Text>
        <IconButton icon="add" size={20} accessibilityLabel={t('events.more', { what })} onPress={() => onChange(value + 1)} disabled={value >= max} />
      </View>
    </View>
  );
}

const useStyles = createStyles(({ colors, type, shadow }) =>
  StyleSheet.create({
    content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl, maxWidth: 680, width: '100%', alignSelf: 'center' },
    head: { gap: spacing.sm, marginBottom: spacing.xs },
    title: type.heading,
    pills: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
    card: {
      padding: spacing.lg,
      gap: spacing.md,
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      ...shadow.card,
    },
    cardTitle: type.subheading,
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    rowText: { ...type.body, flex: 1, fontVariant: ['tabular-nums'] },
    details: { ...type.body, lineHeight: 22 },
    choices: { flexDirection: 'row', gap: spacing.sm },
    choice: {
      flex: 1,
      minHeight: 48,
      flexDirection: 'row',
      gap: 6,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.primary,
      paddingHorizontal: spacing.xs,
    },
    choiceActive: { backgroundColor: colors.primary },
    choiceText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.primary },
    choiceTextActive: { color: colors.textOnPrimary },
    party: { gap: spacing.xs },
    stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    stepLabel: type.bodyStrong,
    stepControls: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    stepValue: { fontFamily: fonts.bold, fontSize: 18, minWidth: 28, textAlign: 'center', color: colors.text, fontVariant: ['tabular-nums'] },
    totals: { gap: 2, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
    total: { ...type.bodyStrong, fontVariant: ['tabular-nums'] },
    note: type.caption,
    person: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm, paddingVertical: 4 },
    personName: { ...type.body, flex: 1 },
    personMeta: { ...type.caption, fontVariant: ['tabular-nums'] },
    danger: { gap: spacing.xs, marginTop: spacing.md },
  })
);
