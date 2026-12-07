import { supabase } from '@/lib/supabase';
import { isDemoMode } from '@/lib/demo/mode';
import { demo } from '@/lib/demo/store';
import type { Community, CommunityMember, CommunityRole } from '@/types/database';

export type Membership = { member: CommunityMember; community: Community };

/** Every community the person belongs to, with their place in each. */
export async function fetchMemberships(userId: string): Promise<Membership[]> {
  if (isDemoMode()) return demo.memberships();
  const { data, error } = await supabase
    .from('community_members')
    .select('*, communities(*)')
    .eq('user_id', userId)
    .order('created_at');
  if (error) throw error;
  return (data as unknown as (CommunityMember & { communities: Community })[]).map(({ communities, ...member }) => ({
    member,
    community: communities,
  }));
}

export async function fetchMembers(communityId: string): Promise<CommunityMember[]> {
  if (isDemoMode()) return demo.members(communityId);
  const { data, error } = await supabase
    .from('community_members')
    .select('*')
    .eq('community_id', communityId)
    .order('display_name');
  if (error) throw error;
  return data;
}

/** Starts a new community with the caller as its admin. */
export async function createCommunity(name: string, tradition = 'Hindu') {
  if (isDemoMode()) throw new Error('Communities can’t be created in the demo.');
  const { data, error } = await supabase.rpc('create_community', { community_name: name.trim(), community_tradition: tradition });
  if (error) throw error;
  return data;
}

/** Joins a community with the code its admin shared. */
export async function joinCommunity(code: string) {
  if (isDemoMode()) throw new Error('You’re already in the demo community.');
  const { data, error } = await supabase.rpc('join_community', { code: code.trim().toUpperCase() });
  if (error) throw error;
  return data;
}

export async function leaveCommunity(communityId: string) {
  if (isDemoMode()) return;
  const { error } = await supabase.rpc('leave_community', { target_community_id: communityId });
  if (error) throw error;
}

export async function setMemberRole(memberId: string, role: CommunityRole) {
  if (isDemoMode()) return demo.setMemberRole(memberId, role);
  const { error } = await supabase.rpc('set_member_role', { target_member_id: memberId, new_role: role });
  if (error) throw error;
}
