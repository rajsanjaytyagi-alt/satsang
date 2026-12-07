import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Chip } from '@/components/ui/Chip';
import { DateTimeField } from '@/components/ui/DateTimeField';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pill } from '@/components/ui/Pill';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { LOCALE } from '@/constants/app';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/AuthContext';
import { defaultEventStart } from '@/lib/calendarGrid';
import { createEvent, fetchEvents, type EventItem, type NewEvent } from '@/lib/data/events';
import { fetchSegments } from '@/lib/data/orgs';
import { notify, showError } from '@/lib/dialog';
import { successFeedback } from '@/lib/haptics';
import { useTranslation } from '@/lib/i18n';
import { usePermission } from '@/lib/permissions';
import { createStyles, useTheme } from '@/lib/theme';
import { useResetOnChange } from '@/lib/useResetOnChange';
import { useScreenData } from '@/lib/useScreenData';
import { formatDay, formatTime, groupByDay } from '@/lib/when';
import type { EventRepeat, Segment } from '@/types/database';

type Data = { events: EventItem[]; segments: Segment[] };

export default function EventsScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { current } = useAuth();
  const canManage = usePermission('manageEvents');
  const [adding, setAdding] = useState(false);
  // Start of today, fixed for this visit, so today's earlier events still show.
  const [from] = useState(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  });
  const orgId = current?.org.id ?? null;
  const { data, loading, refreshing, refresh, reload } = useScreenData<Data>(
    orgId
      ? async () => {
          const [events, segments] = await Promise.all([fetchEvents(orgId, from), fetchSegments(orgId)]);
          return { events, segments };
        }
      : null,
    { events: [], segments: [] },
    { realtime: ['events'], key: orgId ?? '' }
  );
  const segmentName = new Map(data.segments.map((s) => [s.id, s.name]));
  const sections = groupByDay(data.events, (e) => e.starts_at).map((g) => ({ title: formatDay(g.items[0].starts_at), data: g.items }));

  if (!current || !orgId) {
    return (
      <Screen>
        <ScreenHeader line="events" title={t('events.title')} />
        <EmptyState
          icon="calendar-outline"
          title={t('events.joinTitle')}
          message={t('events.joinMessage')}
          actionLabel={t('events.joinAction')}
          onAction={() => router.push('/org/join')}
        />
      </Screen>
    );
  }

  async function add(e: NewEvent) {
    await createEvent(orgId!, e);
    successFeedback();
    setAdding(false);
    notify(t('events.created', { count: e.repeat === 'none' ? 1 : e.occurrences }));
    reload();
  }

  return (
    <Screen>
      <SectionList
        sections={sections}
        keyExtractor={(e) => e.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListHeaderComponent={
          <View>
            <ScreenHeader line="events" title={t('events.title')} subtitle={current.org.name} />
            {canManage && (
              <View style={styles.pad}>
                <Button title={t('events.add')} icon="add" variant="secondary" onPress={() => setAdding(true)} />
              </View>
            )}
          </View>
        }
        renderSectionHeader={({ section }) => (
          <View style={styles.pad}>
            <SectionHeader title={section.title} />
          </View>
        )}
        renderItem={({ item }) => <EventCard event={item} groupNames={item.segment_ids.map((id) => segmentName.get(id)).filter((n): n is string => !!n)} />}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator style={{ marginTop: spacing.xxxl }} color={colors.primary} />
          ) : (
            <EmptyState
              icon="calendar-outline"
              title={t('events.emptyTitle')}
              message={canManage ? t('events.emptyLeaderMessage') : t('events.emptyMessage')}
            />
          )
        }
      />
      {canManage && <EventSheet visible={adding} segments={data.segments} onClose={() => setAdding(false)} onCreate={add} />}
    </Screen>
  );
}

function EventCard({ event: e, groupNames }: { event: EventItem; groupNames: string[] }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { t } = useTranslation();
  const d = new Date(e.starts_at);
  const time = e.ends_at ? t('events.timeRange', { start: formatTime(e.starts_at), end: formatTime(e.ends_at) }) : formatTime(e.starts_at);
  const spotsLeft = e.capacity ? Math.max(0, e.capacity - e.going_people) : null;
  const mine = e.my_status === 'going' ? t('events.youreGoing') : e.my_status === 'maybe' ? t('events.youreMaybe') : e.my_status === 'no' ? t('events.youCantGo') : null;

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/events/[id]', params: { id: e.id } })}
      accessibilityRole="button"
      accessibilityLabel={[
        t('events.cardLabel', { title: e.title, day: formatDay(e.starts_at), time: formatTime(e.starts_at) }),
        e.location,
        mine,
        e.rsvp_enabled && e.going_people > 0 ? t('events.going', { count: e.going_people }) : null,
      ]
        .filter(Boolean)
        .join(', ')}
      style={({ pressed }) => [styles.event, pressed && { opacity: 0.85 }]}>
      <View style={styles.date}>
        <Text style={styles.dateDay}>{d.getDate()}</Text>
        <Text style={styles.dateMonth}>{d.toLocaleDateString(LOCALE, { month: 'short' })}</Text>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={styles.title}>{e.title}</Text>
        <Text style={styles.meta}>
          {time}
          {e.location ? ` · ${e.location}` : ''}
        </Text>
        {(groupNames.length > 0 || mine || e.series_id || (e.rsvp_enabled && (e.going_people > 0 || spotsLeft !== null))) && (
          <View style={styles.pills}>
            {mine && <Pill label={mine} tone={e.my_status === 'going' ? 'success' : 'neutral'} />}
            {groupNames.length > 0 && <Pill label={t('events.forGroups', { groups: groupNames.join(', ') })} tone="accent" />}
            {e.rsvp_enabled && spotsLeft === 0 && <Pill label={t('events.full')} tone="warning" />}
            {e.rsvp_enabled && spotsLeft !== null && spotsLeft > 0 && <Text style={styles.count}>{t('events.spotsLeft', { count: spotsLeft })}</Text>}
            {e.rsvp_enabled && spotsLeft === null && e.going_people > 0 && <Text style={styles.count}>{t('events.going', { count: e.going_people })}</Text>}
            {e.series_id && <Ionicons name="repeat" size={14} color={colors.textSubtle} accessibilityLabel={t('events.repeats')} />}
          </View>
        )}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textSubtle} style={{ alignSelf: 'center' }} />
    </Pressable>
  );
}

const LENGTHS = [1, 2, 3] as const;
const TIMES: Record<Exclude<EventRepeat, 'none'>, number[]> = { weekly: [4, 8, 12, 26], fortnightly: [4, 8, 13, 26], monthly: [3, 6, 12] };

function EventSheet({
  visible,
  segments,
  onClose,
  onCreate,
}: {
  visible: boolean;
  segments: Segment[];
  onClose: () => void;
  onCreate: (e: NewEvent) => Promise<void>;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [title, setTitle] = useState('');
  const [startsAt, setStartsAt] = useState(() => defaultEventStart());
  const [hours, setHours] = useState<number | null>(2);
  const [location, setLocation] = useState('');
  const [details, setDetails] = useState('');
  const [groups, setGroups] = useState<string[]>([]);
  const [repeat, setRepeat] = useState<EventRepeat>('none');
  const [times, setTimes] = useState(4);
  const [rsvp, setRsvp] = useState(true);
  const [capacity, setCapacity] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // When the sheet opened; start times before this count as past.
  const [openedAt, setOpenedAt] = useState(() => Date.now());
  useResetOnChange(visible, () => {
    setOpenedAt(Date.now());
    setTitle('');
    setStartsAt(defaultEventStart());
    setHours(2);
    setLocation('');
    setDetails('');
    setGroups([]);
    setRepeat('none');
    setTimes(4);
    setRsvp(true);
    setCapacity('');
    setError(null);
  });

  const capacityNumber = capacity.trim() ? Number(capacity) : null;
  const capacityBad = capacityNumber !== null && (!Number.isInteger(capacityNumber) || capacityNumber < 1 || capacityNumber > 10000);
  const inPast = startsAt.getTime() < openedAt - 60_000;
  const count = repeat === 'none' ? 1 : times;

  function toggleGroup(id: string) {
    setGroups((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  }
  function pickRepeat(r: EventRepeat) {
    setRepeat(r);
    if (r !== 'none' && !TIMES[r].includes(times)) setTimes(TIMES[r][0]);
  }

  async function create() {
    if (!title.trim()) return setError(t('events.missing'));
    if (capacityBad || inPast) return;
    setBusy(true);
    try {
      await onCreate({
        title,
        startsAt,
        endsAt: hours ? new Date(startsAt.getTime() + hours * 3_600_000) : null,
        location,
        details,
        segmentIds: groups,
        repeat,
        occurrences: count,
        capacity: rsvp ? capacityNumber : null,
        rsvpEnabled: rsvp,
      });
    } catch (e) {
      showError(e, t('events.failed'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('events.sheetTitle')}
      footer={
        <Button
          title={count > 1 ? t('events.createSeries', { count }) : t('events.create')}
          onPress={create}
          loading={busy}
          disabled={capacityBad || inPast}
        />
      }>
      <TextField
        label={t('events.titleLabel')}
        value={title}
        onChangeText={(v) => {
          setTitle(v);
          setError(null);
        }}
        maxLength={120}
        placeholder={t('events.titlePlaceholder')}
        error={error}
      />

      <DateTimeField
        label={t('events.startLabel')}
        value={startsAt}
        onChange={setStartsAt}
        minDate={new Date()}
        strings={{
          previousMonth: t('events.previousMonth'),
          nextMonth: t('events.nextMonth'),
          earlier: t('events.earlier'),
          later: t('events.later'),
          done: t('events.done'),
        }}
      />
      {inPast && <Text style={styles.error}>{t('events.inPast')}</Text>}

      <View style={styles.field}>
        <Text style={styles.label}>{t('events.lengthLabel')}</Text>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {LENGTHS.map((h) => (
            <Chip key={h} label={t('events.hours', { count: h })} selected={hours === h} onPress={() => setHours(h)} role="radio" />
          ))}
          <Chip label={t('events.noEnd')} selected={hours === null} onPress={() => setHours(null)} role="radio" />
        </View>
      </View>

      <TextField label={t('events.locationLabel')} value={location} onChangeText={setLocation} maxLength={200} placeholder={t('events.locationPlaceholder')} />
      <TextField
        label={t('events.detailsLabel')}
        value={details}
        onChangeText={setDetails}
        multiline
        maxLength={2000}
        placeholder={t('events.detailsPlaceholder')}
        style={{ minHeight: 90, textAlignVertical: 'top' }}
      />

      <View style={styles.field}>
        <Text style={styles.label}>{t('events.audienceLabel')}</Text>
        <View style={styles.chips}>
          <Chip label={t('events.everyone')} selected={groups.length === 0} onPress={() => setGroups([])} role="radio" />
          {segments.map((s) => (
            <Chip key={s.id} label={s.name} selected={groups.includes(s.id)} onPress={() => toggleGroup(s.id)} />
          ))}
        </View>
        {segments.length === 0 ? (
          <Text style={styles.hint}>{t('events.noGroups')}</Text>
        ) : groups.length > 0 ? (
          <Text style={styles.hint}>{t('events.audienceGroups')}</Text>
        ) : null}
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>{t('events.repeatLabel')}</Text>
        <SegmentedControl
          options={[
            { value: 'none', label: t('events.repeatNone') },
            { value: 'weekly', label: t('events.repeatWeekly') },
            { value: 'fortnightly', label: t('events.repeatFortnightly') },
            { value: 'monthly', label: t('events.repeatMonthly') },
          ]}
          value={repeat}
          onChange={pickRepeat}
        />
        {repeat !== 'none' && (
          <>
            <Text style={styles.subLabel}>{t('events.timesLabel')}</Text>
            <View style={styles.chips} accessibilityRole="radiogroup">
              {TIMES[repeat].map((n) => (
                <Chip key={n} label={t('events.times', { count: n })} selected={times === n} onPress={() => setTimes(n)} role="radio" />
              ))}
            </View>
          </>
        )}
      </View>

      <Checkbox checked={rsvp} onChange={setRsvp} accessibilityLabel={t('events.rsvp')}>
        <Text style={styles.checkText}>{t('events.rsvp')}</Text>
      </Checkbox>
      {rsvp && (
        <TextField
          label={t('events.capacityLabel')}
          hint={t('events.capacityHint')}
          value={capacity}
          onChangeText={(v) => setCapacity(v.replace(/[^0-9]/g, ''))}
          keyboardType="number-pad"
          maxLength={5}
          error={capacityBad ? t('events.capacityInvalid') : null}
        />
      )}
    </Sheet>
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
    pills: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs, marginTop: 2 },
    count: { ...type.caption, fontVariant: ['tabular-nums'] },
    field: { gap: spacing.sm },
    label: { ...type.caption, fontWeight: '600', color: colors.text },
    subLabel: { ...type.caption, marginTop: spacing.xs },
    hint: type.caption,
    error: { ...type.caption, color: colors.danger, marginTop: -spacing.sm },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    checkText: { ...type.body, color: colors.text },
  })
);
