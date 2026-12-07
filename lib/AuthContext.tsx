import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { updateMyName } from '@/lib/data/account';
import { fetchIsPlatformAdmin, fetchMemberships, setMemberRole, type Membership } from '@/lib/data/orgs';
import { unregisterPush } from '@/lib/push';
import { supabase } from '@/lib/supabase';
import { isDemoMode, setDemoMode } from '@/lib/demo/mode';
import { demo, resetDemo } from '@/lib/demo/store';
import type { OrgRole, Profile } from '@/types/database';

interface AuthState {
  session: Session | null;
  /** True while exploring the in-memory sample data (no Supabase). */
  isDemo: boolean;
  /** Signed in with Supabase, or exploring the demo. */
  isSignedIn: boolean;
  loading: boolean;
  /** The signed-in person's profile (name). Null while loading. */
  profile: Profile | null;
  /** Every org the person belongs to. Personal features need none. */
  memberships: Membership[];
  /** The org in focus on the Community and Events tabs, if any. */
  current: Membership | null;
  /** On the platform team: can set up new orgs. */
  isPlatformAdmin: boolean;
  profileLoading: boolean;
  /** Reloads profile and orgs; `background` skips the loading state. */
  refreshProfile: (options?: { background?: boolean }) => Promise<void>;
  setCurrentOrg: (orgId: string) => void;
  enterDemo: () => void;
  /** Demo only: preview the current org as a different role. */
  setDemoRole: (role: OrgRole) => void;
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
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);

  const refreshProfile = useCallback(async ({ background = false } = {}) => {
    if (isDemoMode()) {
      // The demo store is the source of truth; nothing to fetch.
      setProfile(demo.profile());
      setMemberships(demo.memberships());
      return;
    }
    if (!background) setProfileLoading(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const user = userData.user;
      if (!user) {
        setProfile(null);
        setMemberships([]);
        setIsPlatformAdmin(false);
        return;
      }
      const { data: row } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
      // The sign-up trigger creates the row; fall back to the sign-up name.
      setProfile(
        row ?? {
          id: user.id,
          display_name: String(user.user_metadata?.name ?? user.email ?? ''),
          locale: 'en',
          created_at: user.created_at,
        }
      );
      const [list, platform] = await Promise.all([fetchMemberships(user.id).catch(() => []), fetchIsPlatformAdmin(user.id)]);
      setMemberships(list);
      setIsPlatformAdmin(platform);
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

  // The demo store enforces roles like the database does, so change it there
  // too, for the org in focus only.
  const setDemoRole = useCallback(
    (role: OrgRole) => {
      const focused = memberships.find((m) => m.org.id === currentId) ?? memberships[0];
      if (!focused) return;
      setMemberRole(focused.member.id, role);
      setMemberships((list) => list.map((m) => (m.member.id === focused.member.id ? { ...m, member: { ...m.member, role } } : m)));
    },
    [memberships, currentId]
  );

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
      setCurrentId(null);
      return;
    }
    // Stop notifications for this phone before the session ends.
    await unregisterPush().catch(() => {});
    await supabase.auth.signOut();
  }, [isDemo]);

  const visible = signedIn ? memberships : [];
  const current = visible.find((m) => m.org.id === currentId) ?? visible[0] ?? null;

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
        isPlatformAdmin: signedIn && !isDemo && isPlatformAdmin,
        profileLoading: signedIn && profileLoading,
        refreshProfile,
        setCurrentOrg: setCurrentId,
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
