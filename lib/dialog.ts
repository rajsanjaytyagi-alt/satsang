import { Alert, Platform } from 'react-native';
import { isOnline } from '@/lib/connection';
import { isDemoMode } from '@/lib/demo/mode';

// Alert.alert is a no-op on react-native-web, so fall back to the browser's
// own dialogs there.

export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') {
    window.alert(message ? `${title}\n\n${message}` : title);
    return;
  }
  Alert.alert(title, message);
}

export function confirm(options: {
  title: string;
  message?: string;
  confirmLabel?: string;
  destructive?: boolean;
}): Promise<boolean> {
  const { title, message, confirmLabel = 'OK', destructive } = options;
  if (Platform.OS === 'web') {
    return Promise.resolve(window.confirm(message ? `${title}\n\n${message}` : title));
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      {
        text: confirmLabel,
        style: destructive ? 'destructive' : 'default',
        onPress: () => resolve(true),
      },
    ]);
  });
}

export function showError(error: unknown, title = 'Something went wrong') {
  if (!isOnline() && !isDemoMode()) {
    notify('You’re offline', 'That didn’t save. Try again once you’re back online.');
    return;
  }
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error && 'message' in error
        ? String((error as { message: unknown }).message)
        : 'Please try again.';
  // fetch's own wording ("TypeError: Network request failed") means nothing to staff.
  const message = /network request failed|failed to fetch|load failed/i.test(raw)
    ? 'Couldn’t reach the server. Check the connection and try again.'
    : raw;
  notify(title, message);
}
