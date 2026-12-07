// Mirrors supabase/migrations. Kept hand-written (rather than generated) for
// now; once the project is linked to a real Supabase instance, these can be
// regenerated with `npx supabase gen types typescript`.
//
// NOTE: every row shape below is declared with `type`, not `interface`.
// Supabase's generic client constraints require each field to be assignable
// to `Record<string, unknown>`, and an `interface` never is in a
// conditional-type check, which silently makes Insert/Update resolve to
// `never`.

export type CommunityRole = 'admin' | 'leader' | 'member';

/** Who can see a prayer request. The poster chooses; the default is leaders. */
export type RequestVisibility = 'group' | 'leaders' | 'anonymous';

/** One row per account, created by a trigger at sign-up. */
export type Profile = {
  id: string;
  display_name: string;
  created_at: string;
};

export type Community = {
  id: string;
  name: string;
  /** Free text for now ("Hindu"); groups for other traditions come later. */
  tradition: string;
  /** Short code members type to ask to join. */
  join_code: string;
  created_by: string | null;
  created_at: string;
};

export type CommunityMember = {
  id: string;
  community_id: string;
  user_id: string;
  /** Name shown inside this community (copied from the profile). */
  display_name: string;
  role: CommunityRole;
  created_at: string;
};

/** Private to its writer: no one else, not even admins, can read it. */
export type JournalEntry = {
  id: string;
  user_id: string;
  body: string;
  /** The Gita verse it reflects on, e.g. "2.47", if written from Today. */
  verse_ref: string | null;
  created_at: string;
  updated_at: string;
};

export type PrayerRequest = {
  id: string;
  community_id: string;
  /** Null for others' anonymous requests. Not selectable from the table
   * directly; comes from the list_prayer_requests RPC. */
  author_id: string | null;
  /** Shown as the poster's name unless anonymous. */
  author_name: string | null;
  body: string;
  visibility: RequestVisibility;
  /** How many people have said they're praying for it. */
  prayer_count: number;
  answered_at: string | null;
  created_at: string;
};

export type CommunityEvent = {
  id: string;
  community_id: string;
  title: string;
  details: string | null;
  location: string | null;
  starts_at: string;
  ends_at: string | null;
  created_by: string | null;
  created_at: string;
};

export type Announcement = {
  id: string;
  community_id: string;
  title: string;
  body: string;
  pinned: boolean;
  author_name: string | null;
  created_by: string | null;
  created_at: string;
};

export type RequestPrayer = {
  request_id: string;
  user_id: string;
  created_at: string;
};

export type PushToken = {
  token: string;
  user_id: string;
  platform: 'ios' | 'android' | 'web' | null;
  notify_announcements: boolean;
  notify_events: boolean;
  notify_requests: boolean;
  updated_at: string;
};

export type Feedback = {
  id: string;
  user_id: string | null;
  message: string;
  context: Record<string, unknown>;
  created_at: string;
};

// `Row` is the type as read back; `Insert` relaxes server-assigned defaults;
// `Update` makes everything optional.
type TableDef<Row, OmitOnInsert extends keyof Row, OptionalOnInsert extends keyof Row = never> = {
  Row: Row;
  Insert: Omit<Row, OmitOnInsert | OptionalOnInsert> &
    Partial<Pick<Row, OptionalOnInsert>> &
    Partial<Pick<Row, OmitOnInsert>>;
  Update: Partial<Row>;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      profiles: TableDef<Profile, 'created_at'>;
      communities: TableDef<Community, 'id' | 'created_at' | 'created_by' | 'join_code'>;
      community_members: TableDef<CommunityMember, 'id' | 'created_at'>;
      journal_entries: TableDef<JournalEntry, 'id' | 'created_at' | 'updated_at' | 'user_id', 'verse_ref'>;
      prayer_requests: TableDef<
        PrayerRequest,
        'id' | 'created_at' | 'author_id' | 'author_name' | 'prayer_count',
        'visibility' | 'answered_at'
      >;
      events: TableDef<CommunityEvent, 'id' | 'created_at' | 'created_by', 'details' | 'location' | 'ends_at'>;
      announcements: TableDef<Announcement, 'id' | 'created_at' | 'created_by' | 'author_name', 'pinned'>;
      push_tokens: TableDef<
        PushToken,
        'updated_at' | 'user_id',
        'platform' | 'notify_announcements' | 'notify_events' | 'notify_requests'
      >;
      feedback: TableDef<Feedback, 'id' | 'created_at' | 'user_id', 'context'>;
      request_prayers: TableDef<RequestPrayer, 'created_at' | 'user_id'>;
    };
    Views: Record<string, never>;
    Functions: {
      create_community: { Args: { community_name: string; community_tradition?: string }; Returns: Community };
      join_community: { Args: { code: string }; Returns: Community };
      leave_community: { Args: { target_community_id: string }; Returns: undefined };
      set_member_role: { Args: { target_member_id: string; new_role: CommunityRole }; Returns: CommunityMember };
      pray_for_request: { Args: { target_request_id: string }; Returns: number };
      list_prayer_requests: { Args: { target_community_id: string }; Returns: (PrayerRequest & { prayed: boolean })[] };
      register_push_token: { Args: { device_token: string; device_platform: string }; Returns: PushToken };
      update_my_name: { Args: { new_name: string }; Returns: undefined };
      delete_my_account: { Args: { confirm_names?: string[] | null }; Returns: undefined };
    };
  };
};
