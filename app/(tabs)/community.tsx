import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { Pill } from '@/components/ui/Pill';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/AuthContext';
import {
  deleteAnnouncement,
  fetchAnnouncements,
  fetchReadStats,
  fetchScheduled,
  markAnnouncementsRead,
  postAnnouncement,
  type NewNotice,
  type Notice,
  type ReadStats,
} from '@/lib/data/announcements';
import { fetchMembers, fetchSegments } from '@/lib/data/orgs';
import { addRequest, deleteRequest, fetchRequests, markAnswered, prayFor, type RequestWithPrayed } from '@/lib/data/requests';
import { confirm, showError } from '@/lib/dialog';
import { successFeedback, tapFeedback } from '@/lib/haptics';
import { useTranslation } from '@/lib/i18n';
import { usePermission } from '@/lib/permissions';
import { atHour, dayOptions, defaultSendTime, isTooSoon, SEND_HOURS } from '@/lib/schedule';
import { createStyles, useTheme } from '@/lib/theme';
import { useResetOnChange } from '@/lib/useResetOnChange';
import { useScreenData } from '@/lib/useScreenData';
import { formatDay, formatTime, timeAgo } from '@/lib/when';
import type { Member, NoticeRepeat, RequestVisibility, Segment } from '@/types/database';

type View_ = 'notices' | 'requests';

const VISIBILITIES: RequestVisibility[] = ['leaders', 'group', 'anonymous'];
const VIS_KEY = { leaders: 'Leaders', group: 'Group', anonymous: 'Anonymous' } as const;

export default function CommunityScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { current, memberships, session, isDemo } = useAuth();
  const [chosenView, setChosenView] = useState<View_>('notices');
  const [composing, setComposing] = useState<View_ | null>(null);
  const isAdmin = usePermission('postAnnouncements');
  const canModerate = usePermission('moderateRequests');
  const orgId = current?.org.id ?? null;
  // Prayer requests are optional per org (off by default).
  const requestsOn = !!current?.org.prayer_requests_enabled;
  const view: View_ = requestsOn ? chosenView : 'notices';
  const userId = isDemo ? 'demo-user' : (session?.user.id ?? '');
  // Reload when the org or the person's role in it changes.
  const roleKey = `${orgId ?? ''}:${current?.member.role ?? ''}`;

  const notices = useScreenData<Notice[]>(orgId ? () => fetchAnnouncements(orgId) : null, [], {
    realtime: ['announcements'],
    key: roleKey,
  });
  const scheduled = useScreenData<Notice[]>(orgId && isAdmin ? () => fetchScheduled(orgId) : null, [], { key: roleKey });
  const stats = useScreenData<ReadStats>(orgId && isAdmin ? () => fetchReadStats(orgId) : null, {}, { key: roleKey });
  const members = useScreenData<Member[]>(orgId && isAdmin ? () => fetchMembers(orgId) : null, [], { key: roleKey });
  const segments = useScreenData<Segment[]>(orgId ? () => fetchSegments(orgId) : null, [], { key: orgId ?? '' });
  const requests = useScreenData<RequestWithPrayed[]>(orgId && requestsOn ? () => fetchRequests(orgId) : null, [], {
    key: `${orgId ?? ''}:${requestsOn}`,
  });

  // Opening the feed counts as reading what's in it (for admins' read
  // counts). The "New" markers stay until the next load.
  useEffect(() => {
    const unread = notices.data.filter((n) => !n.read).map((n) => n.id);
    markAnnouncementsRead(unread).catch(() => {});
  }, [notices.data]);

  if (!current) {
    return (
      <Screen>
        <ScreenHeader line="community" title={t('community.title')} />
        <EmptyState
          icon="people-outline"
          title={t('community.joinTitle')}
          message={t('community.joinMessage')}
          actionLabel={t('community.joinAction')}
          onAction={() => router.push('/org/join')}
        />
      </Screen>
    );
  }

  const active = view === 'notices' ? notices : requests;
  const groupName = (id: string) => segments.data.find((s) => s.id === id)?.name;
  const groupsLabel = (n: Notice) => n.segment_ids.map(groupName).filter(Boolean).join(', ');

  function reloadNotices() {
    notices.reload();
    scheduled.reload();
    stats.reload();
  }

  async function pray(r: RequestWithPrayed) {
    if (r.prayed) return;
    tapFeedback();
    requests.setData((list) => list.map((x) => (x.id === r.id ? { ...x, prayed: true, prayer_count: x.prayer_count + 1 } : x)));
    try {
      const count = await prayFor(r.id);
      requests.setData((list) => list.map((x) => (x.id === r.id ? { ...x, prayer_count: count } : x)));
    } catch (e) {
      requests.setData((list) => list.map((x) => (x.id === r.id ? { ...x, prayed: false, prayer_count: x.prayer_count - 1 } : x)));
      showError(e, t('requests.saveFailed'));
    }
  }

  async function requestActions(r: RequestWithPrayed) {
    const mine = r.author_id === userId;
    if (mine && !r.answered_at) {
      const ok = await confirm({ title: t('requests.answeredTitle'), message: t('requests.answeredMessage'), confirmLabel: t('requests.answeredConfirm') });
      if (ok) {
        await markAnswered(r.id).catch((e) => showError(e));
        requests.reload();
      }
      return;
    }
    if (mine || canModerate) {
      const ok = await confirm({ title: t('requests.removeTitle'), confirmLabel: t('common.remove'), destructive: true });
      if (ok) {
        await deleteRequest(r.id).catch((e) => showError(e));
        requests.reload();
      }
    }
  }

  async function removeNotice(n: Notice) {
    const ok = await confirm({ title: t('notices.removeTitle'), confirmLabel: t('notices.removeConfirm'), destructive: true });
    if (ok) {
      await deleteAnnouncement(n.id).catch((e) => showError(e));
      reloadNotices();
    }
  }

  async function cancelScheduled(n: Notice) {
    const ok = await confirm({
      title: t('notices.cancelTitle'),
      message: n.repeat === 'none' ? undefined : t('notices.cancelRepeatingMessage'),
      confirmLabel: t('notices.cancelConfirm'),
      destructive: true,
    });
    if (ok) {
      await deleteAnnouncement(n.id).catch((e) => showError(e));
      scheduled.reload();
    }
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={active.refreshing} onRefresh={active.refresh} />}>
        <ScreenHeader
          line="community"
          title={current.org.name}
          subtitle={memberships.length > 1 ? t('community.orgCount', { count: memberships.length }) : undefined}
        />
        <View style={styles.body}>
          <View style={styles.toolbar}>
            <View style={{ flex: 1 }}>
              {requestsOn ? (
                <SegmentedControl<View_>
                  options={[
                    { value: 'notices', label: t('community.notices') },
                    { value: 'requests', label: t('community.requests') },
                  ]}
                  value={view}
                  onChange={setChosenView}
                />
              ) : (
                <Text style={styles.viewTitle} accessibilityRole="header">
                  {t('community.notices')}
                </Text>
              )}
            </View>
            <Pressable
              onPress={() => router.push('/org/members')}
              accessibilityRole="button"
              accessibilityLabel={t('community.members')}
              hitSlop={6}
              style={({ pressed }) => [styles.members, pressed && { opacity: 0.7 }]}>
              <Ionicons name="people-outline" size={20} color={colors.primary} />
            </Pressable>
          </View>

          {view === 'requests' && <Button title={t('requests.share')} icon="add" onPress={() => setComposing('requests')} />}
          {view === 'notices' && isAdmin && <Button title={t('notices.post')} icon="add" variant="secondary" onPress={() => setComposing('notices')} />}

          {view === 'notices' && isAdmin && scheduled.data.length > 0 && (
            <View style={styles.scheduled}>
              <View style={styles.scheduledHead}>
                <Ionicons name="time-outline" size={16} color={colors.textMuted} />
                <Text style={styles.scheduledTitle}>{t('notices.scheduledHeading', { count: scheduled.data.length })}</Text>
              </View>
              {scheduled.data.map((n) => (
                <View key={n.id} style={styles.scheduledRow}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.scheduledName} numberOfLines={1}>
                      {n.title}
                    </Text>
                    <Text style={styles.metaWrap}>
                      {[
                        t('notices.sendsAt', { day: formatDay(n.send_at), time: formatTime(n.send_at) }),
                        n.repeat === 'weekly' ? t('notices.repeatsWeekly') : n.repeat === 'monthly' ? t('notices.repeatsMonthly') : null,
                        n.audience === 'segments' ? t('notices.forGroups', { groups: groupsLabel(n) }) : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </View>
                  <IconButton icon="close" size={18} accessibilityLabel={t('notices.cancelConfirm')} onPress={() => cancelScheduled(n)} />
                </View>
              ))}
              <Text style={styles.scheduledFooter}>{t('notices.scheduledFooter')}</Text>
            </View>
          )}

          {active.loading ? (
            <ActivityIndicator style={{ marginTop: spacing.xxl }} color={colors.primary} />
          ) : view === 'notices' ? (
            notices.data.length === 0 ? (
              <EmptyState icon="megaphone-outline" title={t('notices.emptyTitle')} message={t('notices.emptyMessage')} />
            ) : (
              notices.data.map((n) => {
                const stat = stats.data[n.id];
                return (
                  <View key={n.id} style={[styles.card, !n.read && styles.cardUnread]}>
                    <View style={styles.cardTop}>
                      {!n.read && <Pill label={t('notices.new')} tone="accent" />}
                      {n.pinned && <Pill label={t('notices.pinned')} tone="primary" />}
                      <Text style={styles.meta} numberOfLines={1}>
                        {n.author_name ?? t('notices.adminFallback')} · {timeAgo(n.published_at ?? n.created_at)}
                      </Text>
                      {isAdmin && <IconButton icon="ellipsis-horizontal" size={18} accessibilityLabel={t('notices.actionsLabel')} onPress={() => removeNotice(n)} />}
                    </View>
                    <Text style={styles.cardTitle}>{n.title}</Text>
                    <Text style={styles.cardBody}>{n.body}</Text>
                    {(n.audience === 'segments' || (isAdmin && stat)) && (
                      <View style={styles.cardFoot}>
                        {n.audience === 'segments' && <Pill label={t('notices.forGroups', { groups: groupsLabel(n) })} tone="info" />}
                        {isAdmin && stat && (
                          <View style={styles.reads}>
                            <Ionicons name="eye-outline" size={14} color={colors.textMuted} />
                            <Text style={styles.readsText}>{t('notices.readBy', { reads: stat.reads, count: stat.audience })}</Text>
                          </View>
                        )}
                      </View>
                    )}
                  </View>
                );
              })
            )
          ) : requests.data.length === 0 ? (
            <EmptyState icon="heart-outline" title={t('requests.emptyTitle')} message={t('requests.emptyMessage')} />
          ) : (
            requests.data.map((r) => {
              const mine = r.author_id === userId;
              return (
                <View key={r.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <Text style={styles.author}>{r.visibility === 'anonymous' ? t('requests.anonymous') : (r.author_name ?? t('requests.memberFallback'))}</Text>
                    <Text style={styles.meta}>{timeAgo(r.created_at)}</Text>
                    {(mine || canModerate) && (
                      <IconButton
                        icon="ellipsis-horizontal"
                        size={18}
                        accessibilityLabel={mine && !r.answered_at ? t('requests.markAnsweredLabel') : t('requests.removeLabel')}
                        onPress={() => requestActions(r)}
                      />
                    )}
                  </View>
                  <Text style={styles.cardBody}>{r.body}</Text>
                  <View style={styles.cardBottom}>
                    <View style={styles.pills}>
                      {r.visibility === 'leaders' && <Pill label={t('requests.leadersOnly')} tone="info" />}
                      {r.answered_at && <Pill label={t('requests.answered')} tone="success" />}
                      {mine && <Pill label={t('requests.yours')} />}
                    </View>
                    <Pressable
                      onPress={() => pray(r)}
                      accessibilityRole="button"
                      aria-checked={r.prayed}
                      accessibilityLabel={r.prayed ? t('requests.prayingLabel', { count: r.prayer_count }) : t('requests.prayLabel', { count: r.prayer_count })}
                      hitSlop={6}
                      style={[styles.pray, r.prayed && styles.prayed]}>
                      <Ionicons name={r.prayed ? 'heart' : 'heart-outline'} size={16} color={r.prayed ? colors.textOnPrimary : colors.primary} />
                      <Text style={[styles.prayText, r.prayed && { color: colors.textOnPrimary }]}>
                        {r.prayed ? t('requests.praying') : t('requests.pray')} · {r.prayer_count}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      <RequestSheet
        visible={composing === 'requests'}
        onClose={() => setComposing(null)}
        onSend={async (body, visibility) => {
          await addRequest(current.org.id, body, visibility);
          successFeedback();
          setComposing(null);
          requests.reload();
        }}
      />
      <NoticeSheet
        visible={composing === 'notices'}
        segments={segments.data}
        memberCount={members.data.length}
        onClose={() => setComposing(null)}
        onSend={async (notice) => {
          await postAnnouncement(current.org.id, notice);
          successFeedback();
          setComposing(null);
          reloadNotices();
        }}
      />
    </Screen>
  );
}

function RequestSheet({ visible, onClose, onSend }: { visible: boolean; onClose: () => void; onSend: (body: string, v: RequestVisibility) => Promise<void> }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [body, setBody] = useState('');
  const [visibility, setVisibility] = useState<RequestVisibility>('leaders');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useResetOnChange(visible, () => {
    setBody('');
    setVisibility('leaders');
    setError(null);
  });

  async function send() {
    if (!body.trim()) return setError(t('requests.bodyMissing'));
    setBusy(true);
    try {
      await onSend(body, visibility);
    } catch (e) {
      showError(e, t('requests.shareFailed'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet visible={visible} onClose={onClose} title={t('requests.sheetTitle')} footer={<Button title={t('requests.shareButton')} onPress={send} loading={busy} />}>
      <TextField
        label={t('requests.bodyLabel')}
        value={body}
        onChangeText={(v) => {
          setBody(v);
          setError(null);
        }}
        multiline
        maxLength={1000}
        placeholder={t('requests.bodyPlaceholder')}
        error={error}
        style={{ minHeight: 110, textAlignVertical: 'top' }}
      />
      <Text style={styles.label}>{t('requests.whoLabel')}</Text>
      <View style={styles.choices} accessibilityRole="radiogroup">
        {VISIBILITIES.map((v) => {
          const label = t(`requests.vis${VIS_KEY[v]}`);
          const detail = t(`requests.vis${VIS_KEY[v]}Detail`);
          return (
            <Pressable
              key={v}
              accessibilityRole="radio"
              aria-checked={visibility === v}
              accessibilityLabel={`${label}. ${detail}`}
              onPress={() => setVisibility(v)}
              style={[styles.choice, visibility === v && styles.choiceActive]}>
              <Text style={styles.choiceTitle}>{label}</Text>
              <Text style={styles.choiceDetail}>{detail}</Text>
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}

const hourLabel = (h: number) => formatTime(atHour(new Date(), h).toISOString());

/** Compose a notice: who it's for, when it goes out, and whether it repeats. */
function NoticeSheet({
  visible,
  segments,
  memberCount,
  onClose,
  onSend,
}: {
  visible: boolean;
  segments: Segment[];
  memberCount: number;
  onClose: () => void;
  onSend: (notice: NewNotice) => Promise<void>;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [groups, setGroups] = useState<string[]>([]);
  const [when, setWhen] = useState<'now' | 'later'>('now');
  const [dayOffset, setDayOffset] = useState(0);
  const [hour, setHour] = useState<number>(SEND_HOURS[0]);
  const [repeat, setRepeat] = useState<NoticeRepeat>('none');
  const [pinned, setPinned] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const days = dayOptions();
  useResetOnChange(visible, () => {
    const d = defaultSendTime();
    setTitle('');
    setBody('');
    setGroups([]);
    setWhen('now');
    setDayOffset(d.dayOffset);
    setHour(d.hour);
    setRepeat('none');
    setPinned(false);
    setError(null);
  });

  const sendAt = when === 'later' ? atHour(days[dayOffset].date, hour) : null;
  const tooSoon = !!sendAt && isTooSoon(sendAt);

  function toggleGroup(id: string) {
    setGroups((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  }

  async function send() {
    if (!title.trim() || !body.trim()) return setError(t('notices.missing'));
    if (tooSoon) return;
    setBusy(true);
    try {
      await onSend({ title, body, segmentIds: groups, sendAt, repeat, pinned });
    } catch (e) {
      showError(e, t('notices.failed'));
    } finally {
      setBusy(false);
    }
  }

  const audienceHint =
    segments.length === 0
      ? t('notices.noGroups')
      : groups.length > 0
        ? t('notices.audienceGroups')
        : memberCount > 0
          ? t('notices.audienceEveryone', { count: memberCount })
          : null;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('notices.sheetTitle')}
      footer={<Button title={when === 'now' ? t('notices.postNow') : t('notices.schedule')} onPress={send} loading={busy} disabled={tooSoon} />}>
      <TextField
        label={t('notices.titleLabel')}
        value={title}
        onChangeText={(v) => {
          setTitle(v);
          setError(null);
        }}
        maxLength={120}
        placeholder={t('notices.titlePlaceholder')}
      />
      <TextField
        label={t('notices.messageLabel')}
        value={body}
        onChangeText={(v) => {
          setBody(v);
          setError(null);
        }}
        multiline
        maxLength={2000}
        error={error}
        style={{ minHeight: 110, textAlignVertical: 'top' }}
      />

      <View style={styles.field}>
        <Text style={styles.label}>{t('notices.audienceLabel')}</Text>
        <View style={styles.chips}>
          <Chip label={t('notices.everyone')} selected={groups.length === 0} onPress={() => setGroups([])} role="radio" />
          {segments.map((s) => (
            <Chip key={s.id} label={s.name} selected={groups.includes(s.id)} onPress={() => toggleGroup(s.id)} />
          ))}
        </View>
        {audienceHint && <Text style={styles.hint}>{audienceHint}</Text>}
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>{t('notices.whenLabel')}</Text>
        <SegmentedControl
          options={[
            { value: 'now', label: t('notices.now') },
            { value: 'later', label: t('notices.later') },
          ]}
          value={when}
          onChange={setWhen}
        />
        {when === 'later' && (
          <>
            <Text style={styles.subLabel}>{t('notices.dayLabel')}</Text>
            <View style={styles.chips} accessibilityRole="radiogroup">
              {days.map((d) => (
                <Chip key={d.key} label={formatDay(d.date.toISOString())} selected={dayOffset === d.offset} onPress={() => setDayOffset(d.offset)} role="radio" />
              ))}
            </View>
            <Text style={styles.subLabel}>{t('notices.timeLabel')}</Text>
            <View style={styles.chips} accessibilityRole="radiogroup">
              {SEND_HOURS.map((h) => (
                <Chip key={h} label={hourLabel(h)} selected={hour === h} onPress={() => setHour(h)} role="radio" />
              ))}
            </View>
            {tooSoon && <Text style={styles.error}>{t('notices.tooSoon')}</Text>}
          </>
        )}
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>{t('notices.repeatLabel')}</Text>
        <SegmentedControl
          options={[
            { value: 'none', label: t('notices.repeatNone') },
            { value: 'weekly', label: t('notices.repeatWeekly') },
            { value: 'monthly', label: t('notices.repeatMonthly') },
          ]}
          value={repeat}
          onChange={setRepeat}
        />
      </View>

      <Checkbox checked={pinned} onChange={setPinned} accessibilityLabel={t('notices.pin')}>
        <Text style={styles.checkText}>{t('notices.pin')}</Text>
      </Checkbox>
    </Sheet>
  );
}

const useStyles = createStyles(({ colors, type, shadow }) =>
  StyleSheet.create({
    content: { paddingBottom: spacing.xxxl },
    body: { paddingHorizontal: spacing.lg, gap: spacing.md, maxWidth: 680, width: '100%', alignSelf: 'center' },
    toolbar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    viewTitle: type.subheading,
    members: {
      width: 44,
      height: 44,
      borderRadius: radius.md,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    scheduled: {
      padding: spacing.md,
      gap: spacing.sm,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.border,
    },
    scheduledHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    scheduledTitle: type.overline,
    scheduledRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    scheduledName: type.bodyStrong,
    scheduledFooter: type.caption,
    card: {
      padding: spacing.lg,
      gap: spacing.sm,
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      ...shadow.card,
    },
    cardUnread: { borderLeftWidth: 3, borderLeftColor: colors.accent },
    cardTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, justifyContent: 'space-between' },
    cardTitle: { ...type.subheading, fontSize: 17 },
    cardBody: { ...type.body, lineHeight: 22 },
    cardFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, flexWrap: 'wrap', marginTop: spacing.xs },
    reads: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: 'auto' },
    readsText: { ...type.caption, fontVariant: ['tabular-nums'] },
    meta: { ...type.caption, flex: 1 },
    metaWrap: type.caption,
    author: { ...type.bodyStrong },
    cardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginTop: spacing.xs },
    pills: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', flex: 1 },
    pray: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      minHeight: 36,
      paddingHorizontal: spacing.md,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    prayed: { backgroundColor: colors.primary },
    prayText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.primary },
    field: { gap: spacing.sm },
    label: { ...type.caption, fontWeight: '600', color: colors.text },
    subLabel: { ...type.caption, marginTop: spacing.xs },
    hint: type.caption,
    error: { ...type.caption, color: colors.danger },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    checkText: { ...type.body, color: colors.text },
    choices: { gap: spacing.sm },
    choice: { padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: 2 },
    choiceActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
    choiceTitle: { ...type.bodyStrong },
    choiceDetail: { ...type.small },
  })
);
