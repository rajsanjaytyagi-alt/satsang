import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

// Per-device preferences (Settings → Notifications). Kept in memory for
// instant reads, saved to the device, and shared live between screens.

export interface Preferences {
  /** A small vibration on taps that matter. */
  haptics: boolean;
  /** Daily reminder to read and reflect, scheduled on this device. */
  reminderOn: boolean;
  /** Minutes after midnight, local time. */
  reminderAt: number;
}

const DEFAULTS: Preferences = { haptics: true, reminderOn: false, reminderAt: 7 * 60 };
const KEY = 'preferences';

let current: Preferences = DEFAULTS;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

let loaded = false;
function load() {
  if (loaded) return;
  loaded = true;
  AsyncStorage.getItem(KEY)
    .then((saved) => {
      const parsed = saved ? (JSON.parse(saved) as Partial<Preferences>) : {};
      current = { ...DEFAULTS, ...parsed };
      emit();
    })
    .catch(() => {});
}

export function getPreferences() {
  load();
  return current;
}

export function setPreference<K extends keyof Preferences>(key: K, value: Preferences[K]) {
  current = { ...current, [key]: value };
  emit();
  AsyncStorage.setItem(KEY, JSON.stringify(current)).catch(() => {});
}

function subscribe(listener: () => void) {
  load();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function usePreferences() {
  return useSyncExternalStore(subscribe, getPreferences, () => DEFAULTS);
}
