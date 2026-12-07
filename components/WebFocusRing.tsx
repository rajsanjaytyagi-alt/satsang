import { useEffect } from 'react';
import { Platform } from 'react-native';
import { useTheme } from '@/lib/theme';

/** Web only: a clear focus ring for keyboard users (WCAG 2.4.7). React
 * Native Web turns the browser's outline off; :focus-visible keeps it away
 * from mouse and touch. */
export function WebFocusRing() {
  const { colors } = useTheme();
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const style = document.createElement('style');
    style.textContent = `*:focus-visible { outline: 3px solid ${colors.primary} !important; outline-offset: 2px; border-radius: 6px; }`;
    document.head.appendChild(style);
    return () => style.remove();
  }, [colors.primary]);
  return null;
}
