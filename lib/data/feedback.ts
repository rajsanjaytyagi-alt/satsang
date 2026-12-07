import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { supabase } from '@/lib/supabase';
import { isDemoMode } from '@/lib/demo/mode';

/** Sends a problem report with the device details support needs to act on it. */
export async function sendFeedback(message: string, screen: string) {
  const context = {
    screen,
    platform: Platform.OS,
    os_version: String(Platform.Version),
    app_version: Constants.expoConfig?.version ?? 'unknown',
    sent_at: new Date().toISOString(),
  };
  if (isDemoMode()) return;
  const { error } = await supabase.from('feedback').insert({ message: message.trim(), context });
  if (error) throw error;
}
