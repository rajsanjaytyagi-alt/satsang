import { supabase } from '@/lib/supabase';
import { isDemoMode } from '@/lib/demo/mode';
import { demo } from '@/lib/demo/store';

/** Permanently deletes the signed-in account, then signs out. An admin who
 * is the last admin of a community deletes that community too, and must pass
 * each such community's exact name to confirm. */
export async function deleteMyAccount(confirmNames: string[] = []) {
  if (isDemoMode()) return;
  const { error } = await supabase.rpc('delete_my_account', { confirm_names: confirmNames });
  if (error) throw error;
  // The login no longer exists; clear the session on this device.
  await supabase.auth.signOut({ scope: 'local' });
}

/** Changes the name the person's communities see. */
export async function updateMyName(name: string) {
  if (isDemoMode()) return demo.renameSelf(name);
  const { error } = await supabase.rpc('update_my_name', { new_name: name });
  if (error) throw error;
  await supabase.auth.updateUser({ data: { name: name.trim() } });
}
