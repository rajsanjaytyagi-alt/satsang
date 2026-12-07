import { supabase } from '@/lib/supabase';
import { isDemoMode } from '@/lib/demo/mode';
import { demo } from '@/lib/demo/store';
import type { CommunityEvent } from '@/types/database';

/** Events from `fromIso` onwards, soonest first. */
export async function fetchEvents(communityId: string, fromIso: string): Promise<CommunityEvent[]> {
  if (isDemoMode()) return demo.events(communityId).filter((e) => (e.ends_at ?? e.starts_at) >= fromIso);
  const { data, error } = await supabase
    .from('events')
    .select('*')
    .eq('community_id', communityId)
    .gte('starts_at', fromIso)
    .order('starts_at');
  if (error) throw error;
  return data;
}

export async function addEvent(row: Omit<CommunityEvent, 'id' | 'created_at' | 'created_by'>) {
  if (isDemoMode()) return demo.addEvent(row);
  const { data, error } = await supabase.from('events').insert(row).select().single();
  if (error) throw error;
  return data;
}

export async function deleteEvent(id: string) {
  if (isDemoMode()) return demo.deleteEvent(id);
  const { error } = await supabase.from('events').delete().eq('id', id);
  if (error) throw error;
}
