// Mirrors supabase/migrations. Kept hand-written (rather than generated) for
// now; once the project is linked to a real Supabase instance, these can be
// regenerated with `npx supabase gen types typescript`.
//
// NOTE: every row shape below is declared with `type`, not `interface`.
// Supabase's generic client constraints require each field to be assignable
// to `Record<string, unknown>`, and an `interface` never is in a
// conditional-type check, which silently makes Insert/Update resolve to
// `never`.

/** admin runs the org; teacher leads classes and events; member is everyone else. */
export type OrgRole = 'admin' | 'teacher' | 'member';

export type OrgKind = 'temple' | 'gurdwara' | 'mosque' | 'church' | 'centre' | 'community';
export type OrgStatus = 'pilot' | 'active' | 'suspended';
export type SegmentKind = 'open' | 'assigned';

/** A faith or tradition (Hindu, Sikh…). Data, not code. */
export type Tradition = {
  slug: string;
  name: string;
  sort_order: number;
};

/** Who can see a prayer request. The poster chooses; the default is leaders. */
export type RequestVisibility = 'group' | 'leaders' | 'anonymous';

/** One row per account, created by a trigger at sign-up. */
export type Profile = {
  id: string;
  display_name: string;
  /** App language, e.g. "en". */
  locale: string;
  created_at: string;
};

/** A temple, gurdwara, mosque, church or community group. */
export type Org = {
  id: string;
  name: string;
  /** A traditions.slug, e.g. "hindu". */
  tradition: string;
  kind: OrgKind;
  suburb: string | null;
  /** Permanent short code members type (or scan) to join. */
  join_code: string;
  /** Prayer requests are optional per org, off by default. */
  prayer_requests_enabled: boolean;
  status: OrgStatus;
  created_by: string | null;
  created_at: string;
};

export type Member = {
  id: string;
  org_id: string;
  user_id: string;
  /** Name shown inside this org (copied from the profile). */
  display_name: string;
  role: OrgRole;
  created_at: string;
};

/** A group within an org that broadcasts can target (Youth, Seniors…). */
export type Segment = {
  id: string;
  org_id: string;
  name: string;
  kind: SegmentKind;
  created_at: string;
};

export type SegmentMember = {
  segment_id: string;
  membership_id: string;
  created_at: string;
};

/** An extra, optionally time- or use-limited join code. Admins only. */
export type Invite = {
  id: string;
  org_id: string;
  code: string;
  label: string | null;
  expires_at: string | null;
  max_uses: number | null;
  uses: number;
  revoked_at: string | null;
  created_by: string | null;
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
  org_id: string;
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

export type EventRepeat = 'none' | 'weekly' | 'fortnightly' | 'monthly';
export type RsvpStatus = 'going' | 'maybe' | 'no';

/** One dated event. Repeating events are one row per date sharing a series_id. */
export type OrgEvent = {
  id: string;
  org_id: string;
  title: string;
  details: string | null;
  location: string | null;
  starts_at: string;
  ends_at: string | null;
  created_by: string | null;
  created_at: string;
  /** Everyone, or only the groups in event_segments. */
  audience: NoticeAudience;
  series_id: string | null;
  repeat: EventRepeat;
  /** Most people (adults + children) who can say they're going. */
  capacity: number | null;
  rsvp_enabled: boolean;
};

export type EventRsvp = {
  event_id: string;
  user_id: string;
  status: RsvpStatus;
  adults: number;
  children: number;
  updated_at: string;
};

export type RsvpSummary = {
  event_id: string;
  going_people: number;
  going_households: number;
  maybe_households: number;
  my_status: RsvpStatus | null;
  my_adults: number | null;
  my_children: number | null;
};

export type NoticeAudience = 'everyone' | 'segments';
export type NoticeStatus = 'scheduled' | 'sent';
export type NoticeRepeat = 'none' | 'weekly' | 'monthly';

/** A notice (broadcast). Posted through the post_announcement RPC. */
export type Announcement = {
  id: string;
  org_id: string;
  title: string;
  body: string;
  pinned: boolean;
  author_name: string | null;
  created_by: string | null;
  created_at: string;
  /** Everyone, or only the groups in announcement_segments. */
  audience: NoticeAudience;
  /** Members only ever see sent notices. */
  status: NoticeStatus;
  /** When it goes (or went) out. */
  send_at: string;
  published_at: string | null;
  repeat: NoticeRepeat;
  /** Also send a push notification when it goes out. */
  push: boolean;
};

export type AnnouncementSegment = { announcement_id: string; segment_id: string };
export type AnnouncementRead = { announcement_id: string; user_id: string; read_at: string };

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
      traditions: TableDef<Tradition, never>;
      platform_admins: TableDef<{ user_id: string; created_at: string }, 'created_at'>;
      profiles: TableDef<Profile, 'created_at', 'locale'>;
      orgs: TableDef<
        Org,
        'id' | 'created_at' | 'created_by' | 'join_code',
        'kind' | 'suburb' | 'prayer_requests_enabled' | 'status'
      >;
      memberships: TableDef<Member, 'id' | 'created_at'>;
      segments: TableDef<Segment, 'id' | 'created_at', 'kind'>;
      segment_members: TableDef<SegmentMember, 'created_at'>;
      invites: TableDef<Invite, 'id' | 'created_at' | 'created_by' | 'uses' | 'code', 'label' | 'expires_at' | 'max_uses' | 'revoked_at'>;
      journal_entries: TableDef<JournalEntry, 'id' | 'created_at' | 'updated_at' | 'user_id', 'verse_ref'>;
      prayer_requests: TableDef<
        PrayerRequest,
        'id' | 'created_at' | 'author_id' | 'author_name' | 'prayer_count',
        'visibility' | 'answered_at'
      >;
      events: TableDef<
        OrgEvent,
        'id' | 'created_at' | 'created_by',
        'details' | 'location' | 'ends_at' | 'audience' | 'series_id' | 'repeat' | 'capacity' | 'rsvp_enabled'
      >;
      event_segments: TableDef<{ event_id: string; segment_id: string }, never>;
      event_rsvps: TableDef<EventRsvp, 'updated_at'>;
      announcements: TableDef<
        Announcement,
        'id' | 'created_at' | 'created_by' | 'author_name' | 'published_at' | 'status',
        'pinned' | 'audience' | 'repeat' | 'push'
      >;
      announcement_segments: TableDef<AnnouncementSegment, never>;
      announcement_reads: TableDef<AnnouncementRead, 'read_at' | 'user_id'>;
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
      create_org: {
        Args: { org_name: string; org_tradition: string; org_kind?: OrgKind; org_suburb?: string | null };
        Returns: Org;
      };
      join_org: { Args: { code: string }; Returns: Org };
      create_invite: {
        Args: { target_org_id: string; invite_label?: string | null; valid_days?: number | null; use_limit?: number | null };
        Returns: Invite;
      };
      leave_org: { Args: { target_org_id: string }; Returns: undefined };
      set_member_role: { Args: { target_member_id: string; new_role: OrgRole }; Returns: Member };
      post_announcement: {
        Args: {
          target_org_id: string;
          notice_title: string;
          notice_body: string;
          segment_ids?: string[] | null;
          send_time?: string | null;
          repeat_rule?: NoticeRepeat;
          is_pinned?: boolean;
          send_push?: boolean;
        };
        Returns: Announcement;
      };
      announcement_read_stats: {
        Args: { target_org_id: string };
        Returns: { announcement_id: string; audience_count: number; read_count: number }[];
      };
      create_event: {
        Args: {
          target_org_id: string;
          event_title: string;
          event_starts_at: string;
          event_ends_at?: string | null;
          event_location?: string | null;
          event_details?: string | null;
          segment_ids?: string[] | null;
          repeat_rule?: EventRepeat;
          occurrences?: number;
          event_capacity?: number | null;
          allow_rsvp?: boolean;
        };
        Returns: OrgEvent[];
      };
      delete_event: { Args: { target_event_id: string; and_following?: boolean }; Returns: number };
      set_rsvp: { Args: { target_event_id: string; rsvp_status: RsvpStatus; adult_count?: number; child_count?: number }; Returns: EventRsvp };
      event_rsvp_summaries: { Args: { target_org_id: string; from_time: string }; Returns: RsvpSummary[] };
      event_rsvp_list: {
        Args: { target_event_id: string };
        Returns: { display_name: string; status: RsvpStatus; adults: number; children: number; updated_at: string }[];
      };
      pray_for_request: { Args: { target_request_id: string }; Returns: number };
      list_prayer_requests: { Args: { target_org_id: string }; Returns: (PrayerRequest & { prayed: boolean })[] };
      register_push_token: { Args: { device_token: string; device_platform: string }; Returns: PushToken };
      update_my_name: { Args: { new_name: string }; Returns: undefined };
      delete_my_account: { Args: { confirm_names?: string[] | null }; Returns: undefined };
    };
  };
};
