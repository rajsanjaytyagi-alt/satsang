import { useAuth } from '@/lib/AuthContext';
import type { CommunityRole } from '@/types/database';

// Mirrors the RLS policies in supabase/migrations. The database is what
// actually enforces these; the app uses them to hide controls a role can't use.
export type Permission =
  | 'postAnnouncements'
  | 'manageEvents'
  | 'seeLeaderRequests' // read prayer requests marked "leaders only"
  | 'moderateRequests' // remove any request
  | 'manageMembers'; // change roles, share the join code

const GRANTS: Record<CommunityRole, Permission[]> = {
  admin: ['postAnnouncements', 'manageEvents', 'seeLeaderRequests', 'moderateRequests', 'manageMembers'],
  leader: ['postAnnouncements', 'manageEvents', 'seeLeaderRequests', 'moderateRequests'],
  member: [],
};

export const ROLE_LABEL: Record<CommunityRole, string> = { admin: 'Admin', leader: 'Leader', member: 'Member' };

export function can(role: CommunityRole | undefined, permission: Permission) {
  return !!role && GRANTS[role].includes(permission);
}

/** Whether the caller can do this in the community currently in focus. */
export function usePermission(permission: Permission) {
  const { current } = useAuth();
  return can(current?.member.role, permission);
}
