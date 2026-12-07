import { supabase } from '@/lib/supabase';
import { isDemoMode } from '@/lib/demo/mode';
import { demo } from '@/lib/demo/store';
import type { Invite, Member, Org, OrgKind, OrgRole, Segment, SegmentKind, Tradition } from '@/types/database';

/** One org the person belongs to, with their place in it. */
export type Membership = { member: Member; org: Org };

/** Every org the person belongs to, with their place in each. */
export async function fetchMemberships(userId: string): Promise<Membership[]> {
  if (isDemoMode()) return demo.memberships();
  const { data, error } = await supabase
    .from('memberships')
    .select('*, orgs(*)')
    .eq('user_id', userId)
    .order('created_at');
  if (error) throw error;
  return (data as unknown as (Member & { orgs: Org })[]).map(({ orgs, ...member }) => ({ member, org: orgs }));
}

export async function fetchMembers(orgId: string): Promise<Member[]> {
  if (isDemoMode()) return demo.members(orgId);
  const { data, error } = await supabase.from('memberships').select('*').eq('org_id', orgId).order('display_name');
  if (error) throw error;
  return data;
}

export async function fetchTraditions(): Promise<Tradition[]> {
  if (isDemoMode()) return demo.traditions();
  const { data, error } = await supabase.from('traditions').select('*').order('sort_order');
  if (error) throw error;
  return data;
}

/** Whether the signed-in person is on the platform team (can create orgs). */
export async function fetchIsPlatformAdmin(userId: string): Promise<boolean> {
  if (isDemoMode()) return false;
  const { data, error } = await supabase.from('platform_admins').select('user_id').eq('user_id', userId).maybeSingle();
  if (error) return false;
  return !!data;
}

/** Platform team only: sets up an org with the caller as its first admin. */
export async function createOrg(input: { name: string; tradition: string; kind: OrgKind; suburb?: string }) {
  if (isDemoMode()) throw new Error('Organisations can’t be created in the demo.');
  const { data, error } = await supabase.rpc('create_org', {
    org_name: input.name.trim(),
    org_tradition: input.tradition,
    org_kind: input.kind,
    org_suburb: input.suburb?.trim() || null,
  });
  if (error) throw error;
  return data;
}

/** Joins an org with its code or an invite code. */
export async function joinOrg(code: string) {
  if (isDemoMode()) throw new Error('You’re already in the demo organisations.');
  const { data, error } = await supabase.rpc('join_org', { code: code.trim().toUpperCase() });
  if (error) throw error;
  return data;
}

export async function leaveOrg(orgId: string) {
  if (isDemoMode()) return;
  const { error } = await supabase.rpc('leave_org', { target_org_id: orgId });
  if (error) throw error;
}

export async function setMemberRole(memberId: string, role: OrgRole) {
  if (isDemoMode()) return demo.setMemberRole(memberId, role);
  const { error } = await supabase.rpc('set_member_role', { target_member_id: memberId, new_role: role });
  if (error) throw error;
}

/** Admins only. */
export async function updateOrgSettings(orgId: string, changes: { name?: string; suburb?: string | null; prayer_requests_enabled?: boolean }) {
  if (isDemoMode()) return demo.updateOrg(orgId, changes);
  const { error } = await supabase.from('orgs').update(changes).eq('id', orgId);
  if (error) throw error;
}

// Segments ----------------------------------------------------------------

export async function fetchSegments(orgId: string): Promise<Segment[]> {
  if (isDemoMode()) return demo.segments(orgId);
  const { data, error } = await supabase.from('segments').select('*').eq('org_id', orgId).order('name');
  if (error) throw error;
  return data;
}

/** Segment ids this membership belongs to. */
export async function fetchMySegmentIds(membershipId: string): Promise<string[]> {
  if (isDemoMode()) return demo.segmentIdsFor(membershipId);
  const { data, error } = await supabase.from('segment_members').select('segment_id').eq('membership_id', membershipId);
  if (error) throw error;
  return data.map((r) => r.segment_id);
}

export async function createSegment(orgId: string, name: string, kind: SegmentKind) {
  if (isDemoMode()) return demo.addSegment(orgId, name, kind);
  const { error } = await supabase.from('segments').insert({ org_id: orgId, name: name.trim(), kind });
  if (error) throw error;
}

export async function deleteSegment(segmentId: string) {
  if (isDemoMode()) return demo.deleteSegment(segmentId);
  const { error } = await supabase.from('segments').delete().eq('id', segmentId);
  if (error) throw error;
}

export async function joinSegment(segmentId: string, membershipId: string) {
  if (isDemoMode()) return demo.joinSegment(segmentId, membershipId);
  const { error } = await supabase.from('segment_members').insert({ segment_id: segmentId, membership_id: membershipId });
  if (error) throw error;
}

export async function leaveSegment(segmentId: string, membershipId: string) {
  if (isDemoMode()) return demo.leaveSegment(segmentId, membershipId);
  const { error } = await supabase.from('segment_members').delete().eq('segment_id', segmentId).eq('membership_id', membershipId);
  if (error) throw error;
}

// Invites -----------------------------------------------------------------

export async function fetchInvites(orgId: string): Promise<Invite[]> {
  if (isDemoMode()) return [];
  const { data, error } = await supabase
    .from('invites')
    .select('*')
    .eq('org_id', orgId)
    .is('revoked_at', null)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function createInvite(orgId: string, options: { label?: string; validDays?: number; useLimit?: number } = {}) {
  if (isDemoMode()) throw new Error('Invites can’t be created in the demo.');
  const { data, error } = await supabase.rpc('create_invite', {
    target_org_id: orgId,
    invite_label: options.label?.trim() || null,
    valid_days: options.validDays ?? null,
    use_limit: options.useLimit ?? null,
  });
  if (error) throw error;
  return data;
}

export async function revokeInvite(inviteId: string) {
  if (isDemoMode()) return;
  const { error } = await supabase.from('invites').update({ revoked_at: new Date().toISOString() }).eq('id', inviteId);
  if (error) throw error;
}
