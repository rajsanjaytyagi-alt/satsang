// Native modules have no implementation under Jest; swap in their mocks.
jest.mock('@react-native-async-storage/async-storage', () =>
  // jest.mock factories are hoisted above imports, so they must use require().
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// Unit tests never talk to Supabase; data-layer code under test runs in demo mode.
jest.mock('@/lib/supabase', () => ({ supabase: {}, isSupabaseConfigured: false }));
