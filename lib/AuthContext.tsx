import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { updateMyName } from '@/lib/data/account';
import { fetchMemberships, type Membership } from '@/lib/data/communities';
import { unregisterPush } from '@/lib/push';
import { supabase } from '@/lib/supabase';
import { isDemoMode, setDemoMode } from '@/lib/demo/mode';
import { demo, resetDemo } from '@/lib/demo/store';
import type { CommunityRole, Profile } from '@/types/database';

interface AuthState {
  session: Session | null;
  /** True while exploring the in-memory sample data (no Supabase). */
  isDemo: boolean;
  /** Signed in with Supabase, or exploring the demo. */
  isSignedIn: boolean;
  loading: boolean;
  /** The signed-in person's profile (name). Null while loading. */
  profile: Profile | null;
  /** Every community the person belongs to. Personal features need none. */
  memberships: Membership[];
  /** The community in focus on the Community and Events tabs, if any. */
  current: Membership | null;
  profileLoading: boolean;
  /** Reloads profile and communities; `background` skips the loading state. */
  refreshProfile: (options?: { background?: boolean }) => Promise<void>;
  setCurrentCommunity: (communityId: string) => void;
  enterDemo: () => void;
  /** Demo only: preview the app as a different role. */
  setDemoRole: (role: CommunityRole) => void;
  /** Saves a new display name and updates it everywhere in the app. */
  renameSelf: (name: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);

  const refreshProfile = useCallback(async ({ background = false } = {}) => {
    if (!background) setProfileLoading(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const user = userData.user;
      if (!user) {
        setProfile(null);
        setMemberships([]);
        return;
      }
      const { data: row } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
      // The sign-up trigger creates the row; fall back to the sign-up name.
      setProfile(
        row ?? {
          id: user.id,
          display_name: String(user.user_metadata?.name ?? user.email ?? ''),
          created_at: user.created_at,
        }
      );
      setMemberships(await fetchMemberships(user.id).catch(() => []));
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    // The profile starts loading as soon as a session arrives. Token
    // refreshes reload quietly in the background.
    let signedInUser: string | null = null;
    const receive = (next: Session | null) => {
      const isNewUser = !!next && next.user.id !== signedInUser;
      signedInUser = next?.user.id ?? null;
      setSession(next);
      if (next && !isDemoMode()) refreshProfile({ background: !isNewUser });
    };
    supabase.auth
      .getSession()
      .then(({ data }) => receive(data.session))
      .catch(() => setSession(null))
      .finally(() => setLoading(false));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => receive(newSession));
    return () => listener.subscription.unsubscribe();
  }, [refreshProfile]);

  const signedIn = isDemo || !!session;

  const enterDemo = useCallback(() => {
    resetDemo();
    setDemoMode(true);
    setIsDemo(true);
    setProfile(demo.profile());
    setMemberships(demo.memberships());
    setCurrentId(null);
    setProfileLoading(false);
  }, []);

  const setDemoRole = useCallback((role: CommunityRole) => {
    setMemberships((list) => list.map((m) => ({ ...m, member: { ...m.member, role } })));
  }, []);

  const renameSelf = useCallback(async (name: string) => {
    await updateMyName(name);
    const trimmed = name.trim();
    setProfile((p) => (p ? { ...p, display_name: trimmed } : p));
    setMemberships((list) => list.map((m) => ({ ...m, member: { ...m.member, display_name: trimmed } })));
  }, []);

  const signOut = useCallback(async () => {
    if (isDemo) {
      setDemoMode(false);
      setIsDemo(false);
      setProfile(null);
      setMemberships([]);
      return;
    }
    // Stop notifications for this phone before the session ends.
    await unregisterPush().catch(() => {});
    await supabase.auth.signOut();
  }, [isDemo]);

  const visible = signedIn ? memberships : [];
  const current = visible.find((m) => m.community.id === currentId) ?? visible[0] ?? null;

  return (
    <AuthContext.Provider
      value={{
        session,
        isDemo,
        isSignedIn: signedIn,
        loading,
        profile: signedIn ? profile : null,
        memberships: visible,
        current,
        profileLoading: signedIn && profileLoading,
        refreshProfile,
        setCurrentCommunity: setCurrentId,
        enterDemo,
        setDemoRole,
        renameSelf,
        signOut,
      }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
