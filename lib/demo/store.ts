import type {
  Announcement,
  Community,
  CommunityEvent,
  CommunityMember,
  CommunityRole,
  JournalEntry,
  PrayerRequest,
  Profile,
  RequestVisibility,
} from '@/types/database';

// In-memory sample data used by demo mode. Shapes match the Supabase rows
// exactly so the data layer can return either interchangeably. Everything
// here is fictional and labelled as a demo. State resets each time demo mode
// is entered.

export const DEMO_USER_ID = 'demo-user';
const CID = 'demo-community';

let counter = 0;
const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(counter++).toString(36)}`;
const minutesAgo = (m: number) => new Date(Date.now() - m * 60000).toISOString();

/** A time `days` from today at the given local hour and minute. */
function atDay(days: number, hour: number, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

/** Days until the next given weekday (0 = Sunday), counting today as 0. */
function untilWeekday(weekday: number) {
  return (weekday - new Date().getDay() + 7) % 7;
}

interface DemoDb {
  profile: Profile;
  communities: Community[];
  members: CommunityMember[];
  journal: JournalEntry[];
  requests: PrayerRequest[];
  /** Request ids the demo user has said they're praying for. */
  prayedFor: Set<string>;
  events: CommunityEvent[];
  announcements: Announcement[];
}

function seed(): DemoDb {
  const profile: Profile = { id: DEMO_USER_ID, display_name: 'Priya Sharma', created_at: minutesAgo(60 * 24 * 40) };
  const community: Community = {
    id: CID,
    name: 'Shanti Satsang (demo)',
    tradition: 'Hindu',
    join_code: 'SHANTI7',
    created_by: DEMO_USER_ID,
    created_at: minutesAgo(60 * 24 * 40),
  };
  const people: [string, string, CommunityRole][] = [
    [DEMO_USER_ID, 'Priya Sharma', 'admin'],
    ['demo-anand', 'Anand Iyer', 'leader'],
    ['demo-meera', 'Meera Patel', 'leader'],
    ['demo-vikram', 'Vikram Rao', 'member'],
    ['demo-kavita', 'Kavita Nair', 'member'],
    ['demo-sunita', 'Sunita Desai', 'member'],
    ['demo-arjun', 'Arjun Mehta', 'member'],
  ];
  const members: CommunityMember[] = people.map(([user_id, display_name, role], i) => ({
    id: `member-${i}`,
    community_id: CID,
    user_id,
    display_name,
    role,
    created_at: minutesAgo(60 * 24 * (40 - i)),
  }));

  const journal: JournalEntry[] = [
    {
      id: uid('journal'),
      user_id: DEMO_USER_ID,
      body: 'Read 2.47 again this morning. Trying to do the work in front of me well and let go of how it turns out. Felt lighter going into the week.',
      verse_ref: '2.47',
      created_at: atDay(-1, 6, 40),
      updated_at: atDay(-1, 6, 40),
    },
    {
      id: uid('journal'),
      user_id: DEMO_USER_ID,
      body: 'Grateful for the kirtan on Sunday and for Meera’s kindness afterwards. Want to call Mum more often.',
      verse_ref: null,
      created_at: atDay(-3, 20, 15),
      updated_at: atDay(-3, 20, 15),
    },
    {
      id: uid('journal'),
      user_id: DEMO_USER_ID,
      body: 'A hard day at work. Sat quietly for ten minutes before dinner and it helped.',
      verse_ref: null,
      created_at: atDay(-6, 18, 50),
      updated_at: atDay(-6, 18, 50),
    },
  ];

  const request = (
    author: string | null,
    body: string,
    visibility: RequestVisibility,
    prayers: number,
    ago: number
  ): PrayerRequest => {
    const m = members.find((x) => x.user_id === author);
    return {
      id: uid('request'),
      community_id: CID,
      author_id: author,
      author_name: visibility === 'anonymous' ? null : (m?.display_name ?? null),
      body,
      visibility,
      prayer_count: prayers,
      answered_at: null,
      created_at: minutesAgo(ago),
    };
  };
  const requests: PrayerRequest[] = [
    request('demo-kavita', 'My father has surgery on Thursday. Please keep him in your prayers.', 'group', 9, 60 * 5),
    request(null, 'Going through a difficult time at home. Prayers for patience and peace.', 'anonymous', 6, 60 * 20),
    request('demo-arjun', 'Exams start next week. Praying for a calm mind.', 'group', 4, 60 * 30),
    request('demo-sunita', 'For my sister, who is unwell. I’d rather only leaders know the details for now.', 'leaders', 2, 60 * 48),
  ];

  const sunday = untilWeekday(0) || 7;
  const wednesday = untilWeekday(3) || 7;
  const event = (
    title: string,
    days: number,
    hour: number,
    durationHours: number,
    location: string,
    details: string | null
  ): CommunityEvent => ({
    id: uid('event'),
    community_id: CID,
    title,
    details,
    location,
    starts_at: atDay(days, hour),
    ends_at: atDay(days, hour + durationHours),
    created_by: 'demo-anand',
    created_at: minutesAgo(60 * 24 * 7),
  });
  const events: CommunityEvent[] = [
    event('Bhagavad Gita study circle', wednesday, 19, 1, 'Community hall, room 2', 'Chapter 3 this week. All welcome, no experience needed.'),
    event('Sunday satsang and kirtan', sunday, 10, 2, 'Community hall', 'Bhajans, a short talk and prasad afterwards.'),
    event('Youth bhajan practice', sunday + 2, 17, 1, 'Music room', null),
    event('Volunteer morning: garden and cleaning', sunday + 6, 8, 3, 'Community hall', 'Gloves provided. Bring a water bottle.'),
    event('Sunday satsang and kirtan', sunday + 7, 10, 2, 'Community hall', 'Bhajans, a short talk and prasad afterwards.'),
  ];

  const announcements: Announcement[] = [
    {
      id: uid('notice'),
      community_id: CID,
      title: 'Welcome to the demo community',
      body: 'This is sample content so you can see how notices look. Nothing here is real.',
      pinned: true,
      author_name: 'Priya Sharma',
      created_by: DEMO_USER_ID,
      created_at: minutesAgo(60 * 24 * 10),
    },
    {
      id: uid('notice'),
      community_id: CID,
      title: 'Prasad roster for December',
      body: 'Thank you to everyone who signed up. The list is on the noticeboard in the hall. A few Sundays still need helpers.',
      pinned: false,
      author_name: 'Meera Patel',
      created_by: 'demo-meera',
      created_at: minutesAgo(60 * 28),
    },
    {
      id: uid('notice'),
      community_id: CID,
      title: 'Parking during the school holidays',
      body: 'The side car park is closed for resurfacing until mid-January. Street parking is available on Park Road.',
      pinned: false,
      author_name: 'Anand Iyer',
      created_by: 'demo-anand',
      created_at: minutesAgo(60 * 24 * 4),
    },
  ];

  return { profile, communities: [community], members, journal, requests, prayedFor: new Set(), events, announcements };
}

let db: DemoDb = seed();

export function resetDemo() {
  db = seed();
}

const copy = <T extends object>(row: T): T => ({ ...row });
const newestFirst = <T extends { created_at: string }>(a: T, b: T) => b.created_at.localeCompare(a.created_at);

function myRole(communityId: string): CommunityRole | null {
  return db.members.find((m) => m.community_id === communityId && m.user_id === DEMO_USER_ID)?.role ?? null;
}

export const demo = {
  profile: () => copy(db.profile),
  renameSelf: (name: string) => {
    db.profile.display_name = name.trim();
    for (const m of db.members) if (m.user_id === DEMO_USER_ID) m.display_name = name.trim();
  },

  // Communities
  memberships: () =>
    db.members
      .filter((m) => m.user_id === DEMO_USER_ID)
      .map((m) => ({ member: copy(m), community: copy(db.communities.find((c) => c.id === m.community_id)!) })),
  members: (communityId: string) =>
    db.members
      .filter((m) => m.community_id === communityId)
      .sort((a, b) => a.display_name.localeCompare(b.display_name))
      .map(copy),
  setMemberRole: (memberId: string, role: CommunityRole) => {
    const m = db.members.find((x) => x.id === memberId);
    if (m) m.role = role;
  },

  // Journal: only ever the demo user's own entries
  journal: () => db.journal.slice().sort(newestFirst).map(copy),
  addJournal: (body: string, verseRef: string | null) => {
    const now = new Date().toISOString();
    const row: JournalEntry = { id: uid('journal'), user_id: DEMO_USER_ID, body: body.trim(), verse_ref: verseRef, created_at: now, updated_at: now };
    db.journal.push(row);
    return copy(row);
  },
  updateJournal: (id: string, body: string) => {
    const row = db.journal.find((j) => j.id === id);
    if (row) Object.assign(row, { body: body.trim(), updated_at: new Date().toISOString() });
  },
  deleteJournal: (id: string) => {
    db.journal = db.journal.filter((j) => j.id !== id);
  },

  // Prayer requests: same visibility rule as the database policy
  requests: (communityId: string) => {
    const role = myRole(communityId);
    const isLeader = role === 'admin' || role === 'leader';
    return db.requests
      .filter((r) => r.community_id === communityId)
      .filter((r) => r.visibility !== 'leaders' || isLeader || r.author_id === DEMO_USER_ID)
      .sort(newestFirst)
      .map((r) => ({ ...r, author_id: r.visibility === 'anonymous' && r.author_id !== DEMO_USER_ID ? null : r.author_id, prayed: db.prayedFor.has(r.id) }));
  },
  addRequest: (communityId: string, body: string, visibility: RequestVisibility) => {
    const row: PrayerRequest = {
      id: uid('request'),
      community_id: communityId,
      author_id: DEMO_USER_ID,
      author_name: visibility === 'anonymous' ? null : db.profile.display_name,
      body: body.trim(),
      visibility,
      prayer_count: 0,
      answered_at: null,
      created_at: new Date().toISOString(),
    };
    db.requests.push(row);
    return copy(row);
  },
  prayFor: (id: string) => {
    const r = db.requests.find((x) => x.id === id);
    if (!r || db.prayedFor.has(id)) return r?.prayer_count ?? 0;
    db.prayedFor.add(id);
    r.prayer_count += 1;
    return r.prayer_count;
  },
  markAnswered: (id: string) => {
    const r = db.requests.find((x) => x.id === id);
    if (r) r.answered_at = new Date().toISOString();
  },
  deleteRequest: (id: string) => {
    db.requests = db.requests.filter((r) => r.id !== id);
  },

  // Events
  events: (communityId: string) =>
    db.events
      .filter((e) => e.community_id === communityId)
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
      .map(copy),
  addEvent: (row: Omit<CommunityEvent, 'id' | 'created_at' | 'created_by'>) => {
    const e: CommunityEvent = { ...row, id: uid('event'), created_by: DEMO_USER_ID, created_at: new Date().toISOString() };
    db.events.push(e);
    return copy(e);
  },
  deleteEvent: (id: string) => {
    db.events = db.events.filter((e) => e.id !== id);
  },

  // Announcements
  announcements: (communityId: string) =>
    db.announcements
      .filter((a) => a.community_id === communityId)
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || newestFirst(a, b))
      .map(copy),
  addAnnouncement: (communityId: string, title: string, body: string) => {
    const a: Announcement = {
      id: uid('notice'),
      community_id: communityId,
      title: title.trim(),
      body: body.trim(),
      pinned: false,
      author_name: db.profile.display_name,
      created_by: DEMO_USER_ID,
      created_at: new Date().toISOString(),
    };
    db.announcements.push(a);
    return copy(a);
  },
  deleteAnnouncement: (id: string) => {
    db.announcements = db.announcements.filter((a) => a.id !== id);
  },
};
