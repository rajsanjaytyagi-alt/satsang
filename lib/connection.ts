import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { useSyncExternalStore } from 'react';

// One app-wide view of the connection. "Unknown" counts as online, so a slow
// first check never flashes the offline banner.
let online = true;
const listeners = new Set<() => void>();

function update(state: NetInfoState) {
  const next = state.isConnected !== false && state.isInternetReachable !== false;
  if (next === online) return;
  online = next;
  listeners.forEach((l) => l());
}

let started = false;
function start() {
  if (started) return;
  started = true;
  NetInfo.addEventListener(update);
}

export function isOnline() {
  start();
  return online;
}

/** Calls `listener` whenever the connection drops or comes back. */
export function onConnectionChange(listener: () => void) {
  start();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useOnline() {
  return useSyncExternalStore(onConnectionChange, isOnline, () => true);
}
