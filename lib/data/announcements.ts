import { supabase } from '@/lib/supabase';
import { isDemoMode } from '@/lib/demo/mode';
import { demo } from '@/lib/demo/store';
import type { Announcement, NoticeRepeat } from '@/types/database';

/** A notice as the feed shows it: who it's for, and whether you've read it. */
export type Notice = Announcement & { segment_ids: string[]; read: boolean };

export type NewNotice = {
  title: string;
  body: string;
  /** Empty means everyone. */
  segmentIds: string[];
  /** Null means now. */
  sendAt: Date | null;
  repeat: NoticeRepeat;
  pinned: boolean;
};

export type ReadStats = Record<string, { audience: number; reads: number }>;

type Row = Announcement & { announcement_segments: { segment_id: string }[] };

const withSegments = (row: Row) => {
  const { announcement_segments, ...rest } = row;
  return { ...rest, segment_ids: announcement_segments.map((s) => s.segment_id) };
};

/** Sent notices meant for the caller: pinned first, then newest. The
 * database only returns the ones meant for them. */
export async function fetchAnnouncements(orgId: string): Promise<Notice[]> {
  if (isDemoMode()) return demo.announcements(orgId);
  const { data, error } = await supabase
    .from('announcements')
    .select('*, announcement_segments(segment_id)')
    .eq('org_id', orgId)
    .eq('status', 'sent')
    .order('pinned', { ascending: false })
    .order('published_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  const notices = (data as unknown as Row[]).map(withSegments);
  const ids = notices.map((n) => n.id);
  if (ids.length === 0) return [];
  const { data: reads, error: readError } = await supabase.from('announcement_reads').select('announcement_id').in('announcement_id', ids);
  if (readError) throw readError;
  const readIds = new Set(reads.map((r) => r.announcement_id));
  return notices.map((n) => ({ ...n, read: readIds.has(n.id) }));
}

/** Admins: notices waiting to go out, soonest first. */
export async function fetchScheduled(orgId: string): Promise<Notice[]> {
  if (isDemoMode()) return demo.scheduledAnnouncements(orgId);
  const { data, error } = await supabase
    .from('announcements')
    .select('*, announcement_segments(segment_id)')
    .eq('org_id', orgId)
    .eq('status', 'scheduled')
    .order('send_at');
  if (error) throw error;
  return (data as unknown as Row[]).map((r) => ({ ...withSegments(r), read: false }));
}

export async function postAnnouncement(orgId: string, notice: NewNotice) {
  if (isDemoMode()) return demo.addAnnouncement(orgId, notice);
  const { data, error } = await supabase.rpc('post_announcement', {
    target_org_id: orgId,
    notice_title: notice.title.trim(),
    notice_body: notice.body.trim(),
    segment_ids: notice.segmentIds.length ? notice.segmentIds : null,
    send_time: notice.sendAt ? notice.sendAt.toISOString() : null,
    repeat_rule: notice.repeat,
    is_pinned: notice.pinned,
  });
  if (error) throw error;
  return data;
}

/** Records that the caller has seen these notices (for admins' read counts). */
export async function markAnnouncementsRead(ids: string[]) {
  if (ids.length === 0) return;
  if (isDemoMode()) return demo.markRead(ids);
  const { error } = await supabase
    .from('announcement_reads')
    .upsert(
      ids.map((announcement_id) => ({ announcement_id })),
      { onConflict: 'announcement_id,user_id', ignoreDuplicates: true }
    );
  if (error) throw error;
}

/** Admins: "read by X of Y" for each sent notice. */
export async function fetchReadStats(orgId: string): Promise<ReadStats> {
  if (isDemoMode()) return demo.readStats(orgId);
  const { data, error } = await supabase.rpc('announcement_read_stats', { target_org_id: orgId });
  if (error) throw error;
  return Object.fromEntries(data.map((s) => [s.announcement_id, { audience: s.audience_count, reads: s.read_count }]));
}

export async function deleteAnnouncement(id: string) {
  if (isDemoMode()) return demo.deleteAnnouncement(id);
  const { error } = await supabase.from('announcements').delete().eq('id', id);
  if (error) throw error;
}
