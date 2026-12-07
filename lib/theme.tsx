import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Appearance, Platform, useColorScheme } from 'react-native';
import { themes, type Theme } from '@/constants/theme';

export type AppearancePreference = 'system' | 'light' | 'dark';

const PREFERENCE_KEY = 'appearance';

interface ThemeState {
  theme: Theme;
  preference: AppearancePreference;
  setPreference: (preference: AppearancePreference) => void;
}

const DARK_QUERY = '(prefers-color-scheme: dark)';

function subscribeToWebScheme(onChange: () => void) {
  const mql = window.matchMedia(DARK_QUERY);
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
}

/** The device's light/dark setting, live. On web this listens to the media
 * query directly, which tracks changes more reliably than useColorScheme. */
function useSystemScheme(): 'light' | 'dark' {
  const native = useColorScheme();
  const web = useSyncExternalStore<'light' | 'dark'>(
    Platform.OS === 'web' ? subscribeToWebScheme : () => () => {},
    () => (Platform.OS === 'web' && window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light'),
    () => 'light'
  );
  if (Platform.OS === 'web') return web;
  return native === 'dark' ? 'dark' : 'light';
}

const ThemeContext = createContext<ThemeState>({
  theme: themes.light,
  preference: 'system',
  setPreference: () => {},
});

/** Follows the device's light/dark setting unless the user picks one in
 * the app (Team tab → Appearance), which is remembered on the device. */
export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useSystemScheme();
  const [preference, setPreferenceState] = useState<AppearancePreference>('system');

  useEffect(() => {
    AsyncStorage.getItem(PREFERENCE_KEY)
      .then((v) => {
        if (v === 'light' || v === 'dark' || v === 'system') setPreferenceState(v);
      })
      .catch(() => {});
  }, []);

  // Native alerts, keyboards and date pickers follow the app's choice too.
  useEffect(() => {
    if (Platform.OS !== 'web') Appearance.setColorScheme(preference === 'system' ? 'unspecified' : preference);
  }, [preference]);

  const setPreference = useCallback((next: AppearancePreference) => {
    setPreferenceState(next);
    AsyncStorage.setItem(PREFERENCE_KEY, next).catch(() => {});
  }, []);

  const scheme = preference === 'system' ? system : preference;
  const value = useMemo(() => ({ theme: themes[scheme], preference, setPreference }), [scheme, preference, setPreference]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext).theme;
}

export function useAppearance() {
  const { preference, setPreference } = useContext(ThemeContext);
  return { preference, setPreference };
}

/** Defines a component's styles in terms of the theme. Call at module
 * scope; the returned hook gives the styles for the active theme, built
 * once per theme:
 *
 *   const useStyles = createStyles(({ colors, type }) => StyleSheet.create({ ... }));
 *   function Thing() { const styles = useStyles(); ... }
 */
export function createStyles<T>(factory: (theme: Theme) => T): () => T {
  const cache = new Map<Theme, T>();
  return function useStyles() {
    const theme = useTheme();
    let styles = cache.get(theme);
    if (!styles) {
      styles = factory(theme);
      cache.set(theme, styles);
    }
    return styles;
  };
}
