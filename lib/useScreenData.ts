import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { isOnline, onConnectionChange } from '@/lib/connection';
import { isDemoMode } from '@/lib/demo/mode';
import { showError } from '@/lib/dialog';
import { supabase } from '@/lib/supabase';

/** Tables that carry a community_id column, so realtime can filter on it.
 * Others (e.g. journal_entries) rely on RLS alone to scope what's delivered. */
const SCOPED_TABLES = new Set(['community_members', 'prayer_requests', 'events', 'announcements']);

const RELOAD_DEBOUNCE_MS = 250;

interface Options {
  /** Postgres tables whose changes should trigger a live reload while the
   * screen is focused (Supabase Realtime). */
  realtime?: string[];
  /** Reload whenever this changes, e.g. the week or day being viewed. */
  key?: string;
}

/** Loads a screen's data and reloads it whenever the tab regains focus, so
 * changes made on one tab (e.g. a new journal entry) show up on the next. With
 * `realtime`, changes made on other devices stream in while it's open. Only
 * the first load shows a spinner; later reloads swap data in place. */
export function useScreenData<T>(loader: (() => Promise<T>) | null, initial: T, options: Options = {}) {
  const { current } = useAuth();
  const communityId = current?.community.id ?? null;
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  // Latest loader, without making `reload` (and the focus effect) depend on it.
  const loaderRef = useRef(loader);
  useEffect(() => {
    loaderRef.current = loader;
  });
  const realtimeKey = (options.realtime ?? []).join(',');

  const reload = useCallback(async () => {
    const load = loaderRef.current;
    if (!load) return;
    try {
      setData(await load());
    } catch (e) {
      // Offline: keep showing the last data; the banner explains why.
      if (isOnline()) showError(e, 'Could not load data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      reload();
      // Catch up as soon as the connection comes back.
      let wasOnline = isOnline();
      const stopWatching = onConnectionChange(() => {
        const nowOnline = isOnline();
        if (nowOnline && !wasOnline) reload();
        wasOnline = nowOnline;
      });
      if (!realtimeKey || !communityId || isDemoMode()) return stopWatching;

      // Coalesce bursts of changes into one reload.
      let timer: ReturnType<typeof setTimeout> | undefined;
      const scheduleReload = () => {
        clearTimeout(timer);
        timer = setTimeout(reload, RELOAD_DEBOUNCE_MS);
      };

      let channel = supabase.channel(`screen:${realtimeKey}:${communityId}:${Date.now()}`);
      for (const table of realtimeKey.split(',')) {
        channel = channel.on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table,
            ...(SCOPED_TABLES.has(table) ? { filter: `community_id=eq.${communityId}` } : {}),
          },
          scheduleReload
        );
      }
      channel.subscribe();

      return () => {
        stopWatching();
        clearTimeout(timer);
        supabase.removeChannel(channel);
      };
    }, [reload, realtimeKey, communityId])
  );

  // Reload when the key changes (not on first render: focus already loads).
  const lastKey = useRef(options.key);
  useEffect(() => {
    if (options.key === lastKey.current) return;
    lastKey.current = options.key;
    const load = loaderRef.current;
    if (!load) return;
    let cancelled = false;
    load()
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && isOnline() && showError(e, 'Could not load data'));
    return () => {
      cancelled = true;
    };
  }, [options.key]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    reload();
  }, [reload]);

  return { data, setData, loading, refreshing, refresh, reload };
}
