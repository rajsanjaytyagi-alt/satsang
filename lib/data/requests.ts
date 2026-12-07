import { supabase } from '@/lib/supabase';
import { isDemoMode } from '@/lib/demo/mode';
import { demo } from '@/lib/demo/store';
import type { PrayerRequest, RequestVisibility } from '@/types/database';

export type RequestWithPrayed = PrayerRequest & { prayed: boolean };

/** Requests the caller may see. The database hides leaders-only requests
 * from members, and the author of anonymous ones from everyone else. */
export async function fetchRequests(communityId: string): Promise<RequestWithPrayed[]> {
  if (isDemoMode()) return demo.requests(communityId);
  const { data, error } = await supabase.rpc('list_prayer_requests', { target_community_id: communityId });
  if (error) throw error;
  return data;
}

export async function addRequest(communityId: string, body: string, visibility: RequestVisibility) {
  if (isDemoMode()) return demo.addRequest(communityId, body, visibility);
  // No `.select()`: author_id isn't readable directly; reload the feed instead.
  const { error } = await supabase.from('prayer_requests').insert({ community_id: communityId, body: body.trim(), visibility });
  if (error) throw error;
}

/** Records that the caller is praying for a request; returns the new count. */
export async function prayFor(requestId: string): Promise<number> {
  if (isDemoMode()) return demo.prayFor(requestId);
  const { data, error } = await supabase.rpc('pray_for_request', { target_request_id: requestId });
  if (error) throw error;
  return data;
}

export async function markAnswered(requestId: string) {
  if (isDemoMode()) return demo.markAnswered(requestId);
  const { error } = await supabase.from('prayer_requests').update({ answered_at: new Date().toISOString() }).eq('id', requestId);
  if (error) throw error;
}

export async function deleteRequest(requestId: string) {
  if (isDemoMode()) return demo.deleteRequest(requestId);
  const { error } = await supabase.from('prayer_requests').delete().eq('id', requestId);
  if (error) throw error;
}
