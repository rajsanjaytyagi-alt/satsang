import { useAuth } from '@/lib/AuthContext';
import type { OrgRole } from '@/types/database';

// Mirrors the RLS policies in supabase/migrations. The database is what
// actually enforces these; the app uses them to hide controls a role can't use.
export type Permission =
  | 'postAnnouncements' // org-wide broadcasts
  | 'manageEvents'
  | 'seeLeaderRequests' // read prayer requests marked "leaders only"
  | 'moderateRequests' // remove any request
  | 'manageMembers' // change roles, share join codes, create invites
  | 'manageOrg'; // settings, segments, features

const GRANTS: Record<OrgRole, Permission[]> = {
  admin: ['postAnnouncements', 'manageEvents', 'seeLeaderRequests', 'moderateRequests', 'manageMembers', 'manageOrg'],
  teacher: ['manageEvents', 'seeLeaderRequests', 'moderateRequests'],
  member: [],
};

export const ROLE_LABEL: Record<OrgRole, string> = { admin: 'Admin', teacher: 'Teacher', member: 'Member' };

export function can(role: OrgRole | undefined, permission: Permission) {
  return !!role && GRANTS[role].includes(permission);
}

/** Whether the caller can do this in the org currently in focus. */
export function usePermission(permission: Permission) {
  const { current } = useAuth();
  return can(current?.member.role, permission);
}
