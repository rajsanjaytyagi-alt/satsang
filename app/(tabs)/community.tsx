import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { Pill } from '@/components/ui/Pill';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/AuthContext';
import { addAnnouncement, deleteAnnouncement, fetchAnnouncements } from '@/lib/data/announcements';
import { addRequest, deleteRequest, fetchRequests, markAnswered, prayFor, type RequestWithPrayed } from '@/lib/data/requests';
import { confirm, showError } from '@/lib/dialog';
import { successFeedback, tapFeedback } from '@/lib/haptics';
import { usePermission } from '@/lib/permissions';
import { createStyles, useTheme } from '@/lib/theme';
import { useResetOnChange } from '@/lib/useResetOnChange';
import { useScreenData } from '@/lib/useScreenData';
import { timeAgo } from '@/lib/when';
import type { Announcement, RequestVisibility } from '@/types/database';

type View_ = 'notices' | 'requests';

const VISIBILITY: Record<RequestVisibility, { label: string; detail: string }> = {
  leaders: { label: 'Leaders only', detail: 'Only admins and teachers see it, with your name.' },
  group: { label: 'Everyone', detail: 'Everyone in the community sees it, with your name.' },
  anonymous: { label: 'Anonymous', detail: 'Everyone sees it, but not who posted it.' },
};

export default function CommunityScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const { current, memberships, session, isDemo } = useAuth();
  const [chosenView, setChosenView] = useState<View_>('notices');
  const [composing, setComposing] = useState<View_ | null>(null);
  const canPost = usePermission('postAnnouncements');
  const canModerate = usePermission('moderateRequests');
  const orgId = current?.org.id ?? null;
  // Prayer requests are optional per org (off by default).
  const requestsOn = !!current?.org.prayer_requests_enabled;
  const view: View_ = requestsOn ? chosenView : 'notices';
  const userId = isDemo ? 'demo-user' : (session?.user.id ?? '');

  const notices = useScreenData<Announcement[]>(orgId ? () => fetchAnnouncements(orgId) : null, [], {
    realtime: ['announcements'],
    key: orgId ?? '',
  });
  const requests = useScreenData<RequestWithPrayed[]>(orgId && requestsOn ? () => fetchRequests(orgId) : null, [], {
    key: `${orgId ?? ''}:${requestsOn}`,
  });

  if (!current) {
    return (
      <Screen>
        <ScreenHeader line="community" title="Community" />
        <EmptyState
          icon="people-outline"
          title="Join your community"
          message="See notices from your temple, gurdwara or community group. Ask for its join code; it’s often on a poster at the entrance."
          actionLabel="Join with a code"
          onAction={() => router.push('/org/join')}
        />
      </Screen>
    );
  }

  const active = view === 'notices' ? notices : requests;

  async function pray(r: RequestWithPrayed) {
    if (r.prayed) return;
    tapFeedback();
    requests.setData((list) => list.map((x) => (x.id === r.id ? { ...x, prayed: true, prayer_count: x.prayer_count + 1 } : x)));
    try {
      const count = await prayFor(r.id);
      requests.setData((list) => list.map((x) => (x.id === r.id ? { ...x, prayer_count: count } : x)));
    } catch (e) {
      requests.setData((list) => list.map((x) => (x.id === r.id ? { ...x, prayed: false, prayer_count: x.prayer_count - 1 } : x)));
      showError(e, 'Couldn’t save that');
    }
  }

  async function requestActions(r: RequestWithPrayed) {
    const mine = r.author_id === userId;
    if (mine && !r.answered_at) {
      const ok = await confirm({ title: 'Mark as answered?', message: 'People will see it’s been answered. You can still remove it later.', confirmLabel: 'Mark answered' });
      if (ok) {
        await markAnswered(r.id).catch((e) => showError(e));
        requests.reload();
      }
      return;
    }
    if (mine || canModerate) {
      const ok = await confirm({ title: 'Remove this request?', confirmLabel: 'Remove', destructive: true });
      if (ok) {
        await deleteRequest(r.id).catch((e) => showError(e));
        requests.reload();
      }
    }
  }

  async function noticeActions(n: Announcement) {
    if (!canPost) return;
    const ok = await confirm({ title: 'Remove this announcement?', confirmLabel: 'Remove', destructive: true });
    if (ok) {
      await deleteAnnouncement(n.id).catch((e) => showError(e));
      notices.reload();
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
          subtitle={memberships.length > 1 ? `${memberships.length} communities` : undefined}
        />
        <View style={styles.body}>
          <View style={styles.toolbar}>
            <View style={{ flex: 1 }}>
              {requestsOn ? (
                <SegmentedControl<View_>
                  options={[
                    { value: 'notices', label: 'Notices' },
                    { value: 'requests', label: 'Prayer requests' },
                  ]}
                  value={view}
                  onChange={setChosenView}
                />
              ) : (
                <Text style={styles.viewTitle} accessibilityRole="header">
                  Notices
                </Text>
              )}
            </View>
            <Pressable
              onPress={() => router.push('/org/members')}
              accessibilityRole="button"
              accessibilityLabel="Members"
              hitSlop={6}
              style={({ pressed }) => [styles.members, pressed && { opacity: 0.7 }]}>
              <Ionicons name="people-outline" size={20} color={colors.primary} />
            </Pressable>
          </View>

          {view === 'requests' && <Button title="Share a prayer request" icon="add" onPress={() => setComposing('requests')} />}
          {view === 'notices' && canPost && <Button title="Post an announcement" icon="add" variant="secondary" onPress={() => setComposing('notices')} />}

          {active.loading ? (
            <ActivityIndicator style={{ marginTop: spacing.xxl }} color={colors.primary} />
          ) : view === 'notices' ? (
            notices.data.length === 0 ? (
              <EmptyState icon="megaphone-outline" title="No announcements yet" message="Admins post notices here for everyone in the community." />
            ) : (
              notices.data.map((n) => (
                <View key={n.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    {n.pinned && <Pill label="Pinned" tone="primary" />}
                    <Text style={styles.meta}>
                      {n.author_name ?? 'Admin'} · {timeAgo(n.created_at)}
                    </Text>
                    {canPost && <IconButton icon="ellipsis-horizontal" size={18} accessibilityLabel="Remove announcement" onPress={() => noticeActions(n)} />}
                  </View>
                  <Text style={styles.cardTitle}>{n.title}</Text>
                  <Text style={styles.cardBody}>{n.body}</Text>
                </View>
              ))
            )
          ) : requests.data.length === 0 ? (
            <EmptyState icon="heart-outline" title="No prayer requests" message="Share what’s on your heart. You choose who sees it." />
          ) : (
            requests.data.map((r) => {
              const mine = r.author_id === userId;
              return (
                <View key={r.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <Text style={styles.author}>{r.visibility === 'anonymous' ? 'Anonymous' : (r.author_name ?? 'Member')}</Text>
                    <Text style={styles.meta}>{timeAgo(r.created_at)}</Text>
                    {(mine || canModerate) && (
                      <IconButton
                        icon="ellipsis-horizontal"
                        size={18}
                        accessibilityLabel={mine && !r.answered_at ? 'Mark as answered' : 'Remove request'}
                        onPress={() => requestActions(r)}
                      />
                    )}
                  </View>
                  <Text style={styles.cardBody}>{r.body}</Text>
                  <View style={styles.cardBottom}>
                    <View style={styles.pills}>
                      {r.visibility === 'leaders' && <Pill label="Leaders only" tone="info" />}
                      {r.answered_at && <Pill label="Answered" tone="success" />}
                      {mine && <Pill label="Yours" />}
                    </View>
                    <Pressable
                      onPress={() => pray(r)}
                      accessibilityRole="button"
                      aria-checked={r.prayed}
                      accessibilityLabel={r.prayed ? `You’re praying. ${r.prayer_count} praying` : `I’m praying. ${r.prayer_count} praying`}
                      hitSlop={6}
                      style={[styles.pray, r.prayed && styles.prayed]}>
                      <Ionicons name={r.prayed ? 'heart' : 'heart-outline'} size={16} color={r.prayed ? colors.textOnPrimary : colors.primary} />
                      <Text style={[styles.prayText, r.prayed && { color: colors.textOnPrimary }]}>
                        {r.prayed ? 'Praying' : 'I’m praying'} · {r.prayer_count}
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
        onClose={() => setComposing(null)}
        onSend={async (title, body) => {
          await addAnnouncement(current.org.id, title, body);
          successFeedback();
          setComposing(null);
          notices.reload();
        }}
      />
    </Screen>
  );
}

function RequestSheet({ visible, onClose, onSend }: { visible: boolean; onClose: () => void; onSend: (body: string, v: RequestVisibility) => Promise<void> }) {
  const styles = useStyles();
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
    if (!body.trim()) return setError('Write your request first.');
    setBusy(true);
    try {
      await onSend(body, visibility);
    } catch (e) {
      showError(e, 'Couldn’t share your request');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet visible={visible} onClose={onClose} title="Share a prayer request" footer={<Button title="Share" onPress={send} loading={busy} />}>
      <TextField
        label="Your request"
        value={body}
        onChangeText={(v) => {
          setBody(v);
          setError(null);
        }}
        multiline
        maxLength={1000}
        placeholder="What would you like prayers for?"
        error={error}
        style={{ minHeight: 110, textAlignVertical: 'top' }}
      />
      <Text style={styles.label}>Who can see it</Text>
      <View style={styles.choices} accessibilityRole="radiogroup">
        {(Object.keys(VISIBILITY) as RequestVisibility[]).map((v) => (
          <Pressable
            key={v}
            accessibilityRole="radio"
            aria-checked={visibility === v}
            accessibilityLabel={`${VISIBILITY[v].label}. ${VISIBILITY[v].detail}`}
            onPress={() => setVisibility(v)}
            style={[styles.choice, visibility === v && styles.choiceActive]}>
            <Text style={styles.choiceTitle}>{VISIBILITY[v].label}</Text>
            <Text style={styles.choiceDetail}>{VISIBILITY[v].detail}</Text>
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

function NoticeSheet({ visible, onClose, onSend }: { visible: boolean; onClose: () => void; onSend: (title: string, body: string) => Promise<void> }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useResetOnChange(visible, () => {
    setTitle('');
    setBody('');
    setError(null);
  });

  async function send() {
    if (!title.trim() || !body.trim()) return setError('Add a title and a message.');
    setBusy(true);
    try {
      await onSend(title, body);
    } catch (e) {
      showError(e, 'Couldn’t post the announcement');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet visible={visible} onClose={onClose} title="Post an announcement" subtitle="Everyone in the community will see it." footer={<Button title="Post" onPress={send} loading={busy} />}>
      <TextField label="Title" value={title} onChangeText={setTitle} maxLength={120} placeholder="Sunday satsang moves to 11 am" />
      <TextField
        label="Message"
        value={body}
        onChangeText={setBody}
        multiline
        maxLength={2000}
        error={error}
        style={{ minHeight: 110, textAlignVertical: 'top' }}
      />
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
    card: {
      padding: spacing.lg,
      gap: spacing.sm,
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      ...shadow.card,
    },
    cardTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, justifyContent: 'space-between' },
    cardTitle: { ...type.subheading, fontSize: 17 },
    cardBody: { ...type.body, lineHeight: 22 },
    meta: { ...type.caption, flex: 1 },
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
    label: { ...type.caption, fontWeight: '600', color: colors.text },
    choices: { gap: spacing.sm },
    choice: { padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: 2 },
    choiceActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
    choiceTitle: { ...type.bodyStrong },
    choiceDetail: { ...type.small },
  })
);
