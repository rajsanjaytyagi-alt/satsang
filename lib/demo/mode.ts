// Demo mode runs the whole app against an in-memory sample restaurant
// (lib/demo/store.ts) instead of Supabase, so it can be explored before a
// backend is connected. AuthContext flips this flag; the data layer reads it.

let demoMode = false;

export function isDemoMode() {
  return demoMode;
}

export function setDemoMode(on: boolean) {
  demoMode = on;
}
