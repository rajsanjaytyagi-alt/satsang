import { supabase } from '@/lib/supabase';
import { isDemoMode } from '@/lib/demo/mode';
import { demo } from '@/lib/demo/store';
import type { Announcement } from '@/types/database';

/** Pinned first, then newest. */
export async function fetchAnnouncements(communityId: string): Promise<Announcement[]> {
  if (isDemoMode()) return demo.announcements(communityId);
  const { data, error } = await supabase
    .from('announcements')
    .select('*')
    .eq('community_id', communityId)
    .order('pinned', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function addAnnouncement(communityId: string, title: string, body: string) {
  if (isDemoMode()) return demo.addAnnouncement(communityId, title, body);
  const { data, error } = await supabase
    .from('announcements')
    .insert({ community_id: communityId, title: title.trim(), body: body.trim() })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteAnnouncement(id: string) {
  if (isDemoMode()) return demo.deleteAnnouncement(id);
  const { error } = await supabase.from('announcements').delete().eq('id', id);
  if (error) throw error;
}
