import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { getPreferences } from '@/lib/preferences';

// Short physical confirmation for actions that matter (saving an entry,
// praying for a request). Respects Settings → Notifications. No-ops on web.

const supported = Platform.OS === 'ios' || Platform.OS === 'android';
const enabled = () => supported && getPreferences().haptics;

/** A light tap: choosing something. */
export function tapFeedback() {
  if (enabled()) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** Something completed: an entry saved, a request posted. */
export function successFeedback() {
  if (enabled()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}
