import { supabase } from '@/lib/supabase';
import { isDemoMode } from '@/lib/demo/mode';
import { demo } from '@/lib/demo/store';
import type { JournalEntry } from '@/types/database';

/** The signed-in person's own entries, newest first. No one else can read them. */
export async function fetchJournal(): Promise<JournalEntry[]> {
  if (isDemoMode()) return demo.journal();
  const { data, error } = await supabase.from('journal_entries').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function addJournalEntry(body: string, verseRef: string | null = null) {
  if (isDemoMode()) return demo.addJournal(body, verseRef);
  const { data, error } = await supabase
    .from('journal_entries')
    .insert({ body: body.trim(), verse_ref: verseRef })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateJournalEntry(id: string, body: string) {
  if (isDemoMode()) return demo.updateJournal(id, body);
  const { error } = await supabase.from('journal_entries').update({ body: body.trim() }).eq('id', id);
  if (error) throw error;
}

export async function deleteJournalEntry(id: string) {
  if (isDemoMode()) return demo.deleteJournal(id);
  const { error } = await supabase.from('journal_entries').delete().eq('id', id);
  if (error) throw error;
}
