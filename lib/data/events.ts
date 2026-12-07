import { supabase } from '@/lib/supabase';
import { isDemoMode } from '@/lib/demo/mode';
import { demo } from '@/lib/demo/store';
import type { EventRepeat, OrgEvent, RsvpStatus } from '@/types/database';

/** An event as the app shows it: who it's for, RSVP totals and your answer. */
export type EventItem = OrgEvent & {
  segment_ids: string[];
  going_people: number;
  going_households: number;
  maybe_households: number;
  my_status: RsvpStatus | null;
  my_adults: number;
  my_children: number;
};

export type NewEvent = {
  title: string;
  startsAt: Date;
  endsAt: Date | null;
  location: string;
  details: string;
  /** Empty means everyone. */
  segmentIds: string[];
  repeat: EventRepeat;
  /** How many dates to create when repeating. */
  occurrences: number;
  capacity: number | null;
  rsvpEnabled: boolean;
};

export type RsvpPerson = { display_name: string; status: RsvpStatus; adults: number; children: number };

/** Events that haven't finished by `fromIso`, soonest first. The database
 * only returns events meant for the caller. */
export async function fetchEvents(orgId: string, fromIso: string): Promise<EventItem[]> {
  if (isDemoMode()) return demo.events(orgId, fromIso);
  const [{ data, error }, { data: sums, error: sumError }] = await Promise.all([
    supabase
      .from('events')
      .select('*, event_segments(segment_id)')
      .eq('org_id', orgId)
      .or(`ends_at.gte.${fromIso},and(ends_at.is.null,starts_at.gte.${fromIso})`)
      .order('starts_at')
      .limit(200),
    supabase.rpc('event_rsvp_summaries', { target_org_id: orgId, from_time: fromIso }),
  ]);
  if (error) throw error;
  if (sumError) throw sumError;
  const byId = new Map(sums.map((s) => [s.event_id, s]));
  return (data as unknown as (OrgEvent & { event_segments: { segment_id: string }[] })[]).map(({ event_segments, ...e }) => {
    const s = byId.get(e.id);
    return {
      ...e,
      segment_ids: event_segments.map((x) => x.segment_id),
      going_people: s?.going_people ?? 0,
      going_households: s?.going_households ?? 0,
      maybe_households: s?.maybe_households ?? 0,
      my_status: s?.my_status ?? null,
      my_adults: s?.my_adults ?? 1,
      my_children: s?.my_children ?? 0,
    };
  });
}

/** Admins and teachers. Creates every date of a repeating event at once. */
export async function createEvent(orgId: string, e: NewEvent) {
  if (isDemoMode()) return demo.addEvent(orgId, e);
  const { data, error } = await supabase.rpc('create_event', {
    target_org_id: orgId,
    event_title: e.title.trim(),
    event_starts_at: e.startsAt.toISOString(),
    event_ends_at: e.endsAt ? e.endsAt.toISOString() : null,
    event_location: e.location.trim() || null,
    event_details: e.details.trim() || null,
    segment_ids: e.segmentIds.length ? e.segmentIds : null,
    repeat_rule: e.repeat,
    occurrences: e.repeat === 'none' ? 1 : e.occurrences,
    event_capacity: e.capacity,
    allow_rsvp: e.rsvpEnabled,
  });
  if (error) throw error;
  return data;
}

/** Removes one date, or it and every later date in its series. */
export async function deleteEvent(id: string, andFollowing = false) {
  if (isDemoMode()) return demo.deleteEvent(id, andFollowing);
  const { error } = await supabase.rpc('delete_event', { target_event_id: id, and_following: andFollowing });
  if (error) throw error;
}

export async function setRsvp(eventId: string, status: RsvpStatus, adults = 1, children = 0) {
  if (isDemoMode()) return demo.setRsvp(eventId, status, adults, children);
  const { error } = await supabase.rpc('set_rsvp', { target_event_id: eventId, rsvp_status: status, adult_count: adults, child_count: children });
  if (error) throw error;
}

export async function withdrawRsvp(eventId: string, userId: string) {
  if (isDemoMode()) return demo.withdrawRsvp(eventId);
  const { error } = await supabase.from('event_rsvps').delete().eq('event_id', eventId).eq('user_id', userId);
  if (error) throw error;
}

/** Admins and teachers: who has answered. */
export async function fetchRsvpList(eventId: string): Promise<RsvpPerson[]> {
  if (isDemoMode()) return demo.rsvpList(eventId);
  const { data, error } = await supabase.rpc('event_rsvp_list', { target_event_id: eventId });
  if (error) throw error;
  return data;
}
