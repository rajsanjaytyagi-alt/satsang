import type { NewNotice, Notice, ReadStats } from '@/lib/data/announcements';
import type { EventItem, NewEvent, RsvpPerson } from '@/lib/data/events';
import type {
  Announcement,
  JournalEntry,
  Member,
  Org,
  OrgEvent,
  OrgRole,
  PrayerRequest,
  Profile,
  RequestVisibility,
  RsvpStatus,
  Segment,
  SegmentKind,
  Tradition,
} from '@/types/database';

// In-memory sample data used by demo mode. Shapes match the Supabase rows
// exactly so the data layer can return either interchangeably. Everything
// here is fictional and labelled as a demo. State resets each time demo mode
// is entered.
//
// The demo is also the pilot sales tool: one Hindu temple and one Sikh
// gurdwara, with the demo person an admin of both, so a committee can see
// the admin tools and (with the role switcher) the member view.

export const DEMO_USER_ID = 'demo-user';
export const DEMO_TEMPLE_ID = 'demo-temple';
export const DEMO_GURDWARA_ID = 'demo-gurdwara';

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
  traditions: Tradition[];
  orgs: Org[];
  members: Member[];
  segments: Segment[];
  /** [segment id, membership id] pairs. */
  segmentMembers: [string, string][];
  journal: JournalEntry[];
  requests: PrayerRequest[];
  /** Request ids the demo user has said they're praying for. */
  prayedFor: Set<string>;
  events: (OrgEvent & { segment_ids: string[] })[];
  /** event id → user id → answer. */
  rsvps: Record<string, Record<string, { status: RsvpStatus; adults: number; children: number }>>;
  announcements: (Announcement & { segment_ids: string[] })[];
  /** Notice ids the demo user has opened. */
  reads: Set<string>;
  /** How many other people have opened each notice (for read counts). */
  otherReads: Record<string, number>;
}

const ME = 'Simran Arora';

function seed(): DemoDb {
  const created = minutesAgo(60 * 24 * 40);
  const profile: Profile = { id: DEMO_USER_ID, display_name: ME, locale: 'en', created_at: created };
  const traditions: Tradition[] = [
    { slug: 'hindu', name: 'Hindu', sort_order: 10 },
    { slug: 'sikh', name: 'Sikh', sort_order: 20 },
  ];
  const orgs: Org[] = [
    {
      id: DEMO_TEMPLE_ID,
      name: 'Shanti Mandir (demo)',
      tradition: 'hindu',
      kind: 'temple',
      suburb: 'Sample Park',
      join_code: 'SHANTI7',
      prayer_requests_enabled: true,
      status: 'pilot',
      created_by: DEMO_USER_ID,
      created_at: created,
    },
    {
      id: DEMO_GURDWARA_ID,
      name: 'Sangat Gurdwara (demo)',
      tradition: 'sikh',
      kind: 'gurdwara',
      suburb: 'Sample Vale',
      join_code: 'SANGAT8',
      prayer_requests_enabled: false,
      status: 'pilot',
      created_by: DEMO_USER_ID,
      created_at: created,
    },
  ];

  const roster: [string, string, string, OrgRole][] = [
    [DEMO_TEMPLE_ID, DEMO_USER_ID, ME, 'admin'],
    [DEMO_TEMPLE_ID, 'demo-anand', 'Anand Iyer', 'teacher'],
    [DEMO_TEMPLE_ID, 'demo-meera', 'Meera Patel', 'admin'],
    [DEMO_TEMPLE_ID, 'demo-vikram', 'Vikram Rao', 'member'],
    [DEMO_TEMPLE_ID, 'demo-kavita', 'Kavita Nair', 'member'],
    [DEMO_TEMPLE_ID, 'demo-sunita', 'Sunita Desai', 'member'],
    [DEMO_TEMPLE_ID, 'demo-arjun', 'Arjun Mehta', 'member'],
    [DEMO_GURDWARA_ID, DEMO_USER_ID, ME, 'admin'],
    [DEMO_GURDWARA_ID, 'demo-harpreet', 'Harpreet Kaur', 'admin'],
    [DEMO_GURDWARA_ID, 'demo-gurdeep', 'Gurdeep Singh', 'teacher'],
    [DEMO_GURDWARA_ID, 'demo-manjit', 'Manjit Kaur', 'member'],
    [DEMO_GURDWARA_ID, 'demo-jaswinder', 'Jaswinder Singh', 'member'],
    [DEMO_GURDWARA_ID, 'demo-navdeep', 'Navdeep Kaur', 'member'],
    [DEMO_GURDWARA_ID, 'demo-amrit', 'Amrit Singh', 'member'],
  ];
  const members: Member[] = roster.map(([org_id, user_id, display_name, role], i) => ({
    id: `member-${i}`,
    org_id,
    user_id,
    display_name,
    role,
    created_at: minutesAgo(60 * 24 * (40 - i)),
  }));
  const memberId = (org: string, user: string) => members.find((m) => m.org_id === org && m.user_id === user)!.id;

  const segmentId = (org_id: string, name: string) => `segment-${org_id}-${name.toLowerCase().replace(/\s+/g, '-')}`;
  const segment = (org_id: string, name: string, kind: SegmentKind): Segment => ({
    id: segmentId(org_id, name),
    org_id,
    name,
    kind,
    created_at: created,
  });
  const T = DEMO_TEMPLE_ID;
  const G = DEMO_GURDWARA_ID;
  const segments: Segment[] = [
    segment(T, 'Youth', 'open'),
    segment(T, 'Seniors', 'open'),
    segment(T, 'Volunteers', 'open'),
    segment(T, 'Committee', 'assigned'),
    segment(G, 'Youth', 'open'),
    segment(G, 'Langar sevadars', 'open'),
    segment(G, 'Punjabi school parents', 'open'),
    segment(G, 'Committee', 'assigned'),
  ];
  const inGroup = (org: string, name: string, users: string[]): [string, string][] => users.map((u) => [segmentId(org, name), memberId(org, u)]);
  const segmentMembers: [string, string][] = [
    ...inGroup(T, 'Volunteers', [DEMO_USER_ID, 'demo-vikram', 'demo-kavita', 'demo-sunita']),
    ...inGroup(T, 'Committee', [DEMO_USER_ID, 'demo-meera']),
    ...inGroup(T, 'Youth', ['demo-arjun']),
    ...inGroup(T, 'Seniors', ['demo-sunita']),
    ...inGroup(G, 'Langar sevadars', [DEMO_USER_ID, 'demo-manjit', 'demo-jaswinder', 'demo-navdeep']),
    ...inGroup(G, 'Punjabi school parents', ['demo-amrit', 'demo-navdeep']),
    ...inGroup(G, 'Committee', ['demo-harpreet']),
  ];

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

  const request = (author: string | null, body: string, visibility: RequestVisibility, prayers: number, ago: number): PrayerRequest => {
    const m = members.find((x) => x.org_id === T && x.user_id === author);
    return {
      id: uid('request'),
      org_id: T,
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
  const saturday = untilWeekday(6) || 7;
  const event = (
    org_id: string,
    title: string,
    days: number,
    hour: number,
    durationHours: number,
    location: string,
    details: string | null,
    extra: Partial<OrgEvent> & { segment_ids?: string[] } = {}
  ): OrgEvent & { segment_ids: string[] } => {
    const { segment_ids = [], ...rest } = extra;
    return {
      id: uid('event'),
      org_id,
      title,
      details,
      location,
      starts_at: atDay(days, hour),
      ends_at: atDay(days, hour + durationHours),
      created_by: org_id === T ? 'demo-anand' : 'demo-gurdeep',
      created_at: minutesAgo(60 * 24 * 7),
      audience: segment_ids.length ? 'segments' : 'everyone',
      series_id: null,
      repeat: 'none',
      capacity: null,
      rsvp_enabled: true,
      ...rest,
      segment_ids,
    };
  };
  const weekly = (seriesId: string) => ({ series_id: seriesId, repeat: 'weekly' as const });
  const events = [
    event(T, 'Bhagavad Gita study circle', wednesday, 19, 1, 'Hall, room 2', 'Chapter 3 this week. All welcome, no experience needed.', weekly('series-gita')),
    event(T, 'Bhagavad Gita study circle', wednesday + 7, 19, 1, 'Hall, room 2', 'Chapter 4. All welcome, no experience needed.', weekly('series-gita')),
    event(T, 'Sunday satsang and kirtan', sunday, 10, 2, 'Main hall', 'Bhajans, a short talk and prasad afterwards.', weekly('series-satsang')),
    event(T, 'Youth bhajan practice', sunday + 2, 17, 1, 'Music room', null, { segment_ids: [segmentId(T, 'Youth')] }),
    event(T, 'Volunteer morning: garden and cleaning', sunday + 6, 8, 3, 'Temple grounds', 'Gloves provided. Bring a water bottle.', {
      segment_ids: [segmentId(T, 'Volunteers')],
      capacity: 12,
    }),
    event(T, 'Sunday satsang and kirtan', sunday + 7, 10, 2, 'Main hall', 'Bhajans, a short talk and prasad afterwards.', weekly('series-satsang')),
    event(T, 'Diwali dinner', sunday + 12, 18, 3, 'Main hall', 'A shared vegetarian dinner. Please RSVP so the kitchen knows numbers.', { capacity: 80 }),
    event(G, 'Sukhmani Sahib path', saturday, 8, 2, 'Darbar hall', 'Join the sangat for the path. Langar follows.'),
    event(G, 'Sunday diwan and langar', sunday, 10, 3, 'Darbar hall', 'Kirtan, katha and Ardas, then langar in the hall downstairs.', weekly('series-diwan')),
    event(G, 'Punjabi and Gurmat class (ages 6–12)', sunday + 1, 16, 1, 'Classroom 1', 'Gurmukhi reading and Sakhis. Parents, please collect on time.', {
      segment_ids: [segmentId(G, 'Punjabi school parents')],
      capacity: 25,
    }),
    event(G, 'Youth kirtan practice', sunday + 3, 18, 1, 'Classroom 2', null, { segment_ids: [segmentId(G, 'Youth')] }),
    event(G, 'Sunday diwan and langar', sunday + 7, 10, 3, 'Darbar hall', 'Kirtan, katha and Ardas, then langar in the hall downstairs.', weekly('series-diwan')),
  ];
  // Sample answers from the fictional members.
  const rsvps: DemoDb['rsvps'] = {};
  const answer = (title: string, nth: number, people: [string, RsvpStatus, number, number][]) => {
    const e = events.filter((x) => x.title === title)[nth];
    rsvps[e.id] = Object.fromEntries(people.map(([u, status, adults, children]) => [u, { status, adults, children }]));
  };
  answer('Sunday satsang and kirtan', 0, [['demo-vikram', 'going', 2, 1], ['demo-kavita', 'going', 1, 0], ['demo-sunita', 'maybe', 1, 0], ['demo-meera', 'going', 2, 2]]);
  answer('Diwali dinner', 0, [['demo-vikram', 'going', 2, 1], ['demo-kavita', 'going', 2, 2], ['demo-arjun', 'going', 1, 0], ['demo-anand', 'maybe', 2, 0]]);
  answer('Volunteer morning: garden and cleaning', 0, [['demo-vikram', 'going', 1, 0], ['demo-sunita', 'going', 1, 0]]);
  answer('Sunday diwan and langar', 0, [['demo-manjit', 'going', 2, 2], ['demo-jaswinder', 'going', 1, 0], ['demo-harpreet', 'going', 2, 1], ['demo-navdeep', 'maybe', 1, 1]]);
  answer('Punjabi and Gurmat class (ages 6–12)', 0, [['demo-amrit', 'going', 1, 2], ['demo-navdeep', 'going', 1, 1]]);

  const notice = (
    org_id: string,
    title: string,
    body: string,
    author: string,
    by: string,
    ago: number,
    extra: Partial<Announcement> & { segment_ids?: string[] } = {}
  ): Announcement & { segment_ids: string[] } => {
    const at = minutesAgo(ago);
    const { segment_ids = [], ...rest } = extra;
    return {
      id: uid('notice'),
      org_id,
      title,
      body,
      pinned: false,
      author_name: author,
      created_by: by,
      created_at: at,
      audience: segment_ids.length ? 'segments' : 'everyone',
      status: 'sent',
      send_at: at,
      published_at: at,
      repeat: 'none',
      push: true,
      ...rest,
      segment_ids,
    };
  };
  const scheduled = (days: number, hour: number): Partial<Announcement> => ({ status: 'scheduled', send_at: atDay(days, hour), published_at: null });
  const announcements = [
    notice(T, 'Welcome to the demo temple', 'This is sample content so you can see how notices look. Nothing here is real.', ME, DEMO_USER_ID, 60 * 24 * 10, { pinned: true }),
    notice(T, 'Prasad roster for December', 'Thank you to everyone who signed up. The list is on the noticeboard in the hall. A few Sundays still need helpers.', 'Meera Patel', 'demo-meera', 60 * 28, { segment_ids: [segmentId(T, 'Volunteers')] }),
    notice(T, 'Parking during the school holidays', 'The side car park is closed for resurfacing until mid-January. Street parking is available on Park Road.', 'Meera Patel', 'demo-meera', 60 * 24 * 4),
    notice(T, 'Youth bhajan night', 'All young people welcome. Bring a friend!', 'Meera Patel', 'demo-meera', 60 * 24 * 2, { segment_ids: [segmentId(T, 'Youth')] }),
    notice(T, 'Reminder: Sunday satsang', 'Satsang and kirtan at 10 am in the main hall, with prasad afterwards.', ME, DEMO_USER_ID, 0, {
      ...scheduled(sunday - 1 || 7, 18),
      repeat: 'weekly',
    }),
    notice(G, 'Welcome to the demo gurdwara', 'This is sample content so you can see how notices look. Nothing here is real.', ME, DEMO_USER_ID, 60 * 24 * 10, { pinned: true }),
    notice(G, 'Langar seva this Sunday', 'We need four more sevadars for washing up after langar. Please speak to Harpreet Kaur ji at the kitchen.', 'Harpreet Kaur', 'demo-harpreet', 60 * 20, {
      segment_ids: [segmentId(G, 'Langar sevadars')],
    }),
    notice(G, 'Punjabi school enrolments open', 'Enrolments for next term are open. Classes run on Monday afternoons for ages 6 to 12.', 'Harpreet Kaur', 'demo-harpreet', 60 * 24 * 3, {
      segment_ids: [segmentId(G, 'Punjabi school parents')],
    }),
    notice(G, 'Sukhmani Sahib path this Saturday', 'Path starts at 8 am in the darbar hall. Langar follows.', ME, DEMO_USER_ID, 0, scheduled(saturday - 1 || 6, 19)),
  ];
  // The welcome notices and older ones are already read; the newest are not.
  const reads = new Set(announcements.filter((n) => n.status === 'sent' && Date.now() - Date.parse(n.created_at) > 3 * 24 * 3600 * 1000).map((n) => n.id));
  const otherReads = Object.fromEntries(announcements.map((n, i) => [n.id, [5, 2, 5, 0, 0, 5, 2, 1, 0][i] ?? 0]));

  return { profile, traditions, orgs, members, segments, segmentMembers, journal, requests, prayedFor: new Set(), events, rsvps, announcements, reads, otherReads };
}

let db: DemoDb = seed();

export function resetDemo() {
  db = seed();
}

const copy = <T extends object>(row: T): T => ({ ...row });
const newestFirst = <T extends { created_at: string }>(a: T, b: T) => b.created_at.localeCompare(a.created_at);

function myRole(orgId: string): OrgRole | null {
  return db.members.find((m) => m.org_id === orgId && m.user_id === DEMO_USER_ID)?.role ?? null;
}

function mySegmentIds(orgId: string) {
  const me = db.members.find((m) => m.org_id === orgId && m.user_id === DEMO_USER_ID);
  return me ? db.segmentMembers.filter(([, m]) => m === me.id).map(([s]) => s) : [];
}

function nextSendAt(from: string, repeat: Announcement['repeat']) {
  const d = new Date(from);
  if (repeat === 'weekly') d.setDate(d.getDate() + 7);
  if (repeat === 'monthly') d.setMonth(d.getMonth() + 1);
  return d.toISOString();
}

/** Queues the next copy of a repeating notice that has just gone out. */
function scheduleNext(src: DemoDb['announcements'][number]) {
  if (src.repeat === 'none') return;
  const copyRow = { ...src, id: uid('notice'), status: 'scheduled' as const, send_at: nextSendAt(src.send_at, src.repeat), published_at: null, segment_ids: [...src.segment_ids] };
  db.announcements.push(copyRow);
  db.otherReads[copyRow.id] = 0;
}

function publishDue() {
  const now = new Date().toISOString();
  for (const a of db.announcements.filter((x) => x.status === 'scheduled' && x.send_at <= now)) {
    a.status = 'sent';
    a.published_at = now;
    scheduleNext(a);
  }
}

export const demo = {
  profile: () => copy(db.profile),
  traditions: () => db.traditions.map(copy),
  renameSelf: (name: string) => {
    db.profile.display_name = name.trim();
    for (const m of db.members) if (m.user_id === DEMO_USER_ID) m.display_name = name.trim();
  },

  // Orgs
  memberships: () =>
    db.members
      .filter((m) => m.user_id === DEMO_USER_ID)
      .map((m) => ({ member: copy(m), org: copy(db.orgs.find((o) => o.id === m.org_id)!) })),
  members: (orgId: string) =>
    db.members
      .filter((m) => m.org_id === orgId)
      .sort((a, b) => a.display_name.localeCompare(b.display_name))
      .map(copy),
  setMemberRole: (memberId: string, role: OrgRole) => {
    const m = db.members.find((x) => x.id === memberId);
    if (m) m.role = role;
  },
  updateOrg: (orgId: string, changes: Partial<Pick<Org, 'name' | 'suburb' | 'prayer_requests_enabled'>>) => {
    if (myRole(orgId) !== 'admin') throw new Error('Only an admin can change these settings.');
    const org = db.orgs.find((o) => o.id === orgId);
    if (org) Object.assign(org, changes);
  },

  // Segments: same rules as the database policies
  segments: (orgId: string) =>
    db.segments
      .filter((s) => s.org_id === orgId)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(copy),
  segmentIdsFor: (membershipId: string) => db.segmentMembers.filter(([, m]) => m === membershipId).map(([s]) => s),
  addSegment: (orgId: string, name: string, kind: SegmentKind) => {
    if (myRole(orgId) !== 'admin') throw new Error('Only an admin can create groups.');
    db.segments.push({ id: uid('segment'), org_id: orgId, name: name.trim(), kind, created_at: new Date().toISOString() });
  },
  deleteSegment: (segmentId: string) => {
    const seg = db.segments.find((s) => s.id === segmentId);
    if (seg && myRole(seg.org_id) !== 'admin') throw new Error('Only an admin can remove groups.');
    db.segments = db.segments.filter((s) => s.id !== segmentId);
    db.segmentMembers = db.segmentMembers.filter(([s]) => s !== segmentId);
  },
  joinSegment: (segmentId: string, membershipId: string) => {
    const seg = db.segments.find((s) => s.id === segmentId);
    if (!seg) throw new Error('Group not found.');
    if (seg.kind !== 'open' && myRole(seg.org_id) !== 'admin') throw new Error('Only an admin can add people to this group.');
    if (!db.segmentMembers.some(([s, m]) => s === segmentId && m === membershipId)) db.segmentMembers.push([segmentId, membershipId]);
  },
  leaveSegment: (segmentId: string, membershipId: string) => {
    db.segmentMembers = db.segmentMembers.filter(([s, m]) => !(s === segmentId && m === membershipId));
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
  requests: (orgId: string) => {
    const role = myRole(orgId);
    const isLeader = role === 'admin' || role === 'teacher';
    return db.requests
      .filter((r) => r.org_id === orgId)
      .filter((r) => r.visibility !== 'leaders' || isLeader || r.author_id === DEMO_USER_ID)
      .sort(newestFirst)
      .map((r) => ({ ...r, author_id: r.visibility === 'anonymous' && r.author_id !== DEMO_USER_ID ? null : r.author_id, prayed: db.prayedFor.has(r.id) }));
  },
  addRequest: (orgId: string, body: string, visibility: RequestVisibility) => {
    if (!db.orgs.find((o) => o.id === orgId)?.prayer_requests_enabled) throw new Error('Prayer requests are turned off here.');
    const row: PrayerRequest = {
      id: uid('request'),
      org_id: orgId,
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

  // Events: the same visibility and capacity rules as the database
  events: (orgId: string, fromIso = ''): EventItem[] => {
    const role = myRole(orgId);
    const isLeader = role === 'admin' || role === 'teacher';
    const mine = mySegmentIds(orgId);
    return db.events
      .filter((e) => e.org_id === orgId && (e.ends_at ?? e.starts_at) >= fromIso)
      .filter((e) => isLeader || e.audience === 'everyone' || e.segment_ids.some((id) => mine.includes(id)))
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
      .map((e) => {
        const answers = Object.values(db.rsvps[e.id] ?? {});
        const me = db.rsvps[e.id]?.[DEMO_USER_ID];
        return {
          ...e,
          segment_ids: [...e.segment_ids],
          going_people: answers.filter((a) => a.status === 'going').reduce((n, a) => n + a.adults + a.children, 0),
          going_households: answers.filter((a) => a.status === 'going').length,
          maybe_households: answers.filter((a) => a.status === 'maybe').length,
          my_status: me?.status ?? null,
          my_adults: me?.adults ?? 1,
          my_children: me?.children ?? 0,
        };
      });
  },
  addEvent: (orgId: string, n: NewEvent) => {
    const role = myRole(orgId);
    if (role !== 'admin' && role !== 'teacher') throw new Error('Only admins and teachers can add events.');
    if (n.segmentIds.some((id) => db.segments.find((s) => s.id === id)?.org_id !== orgId)) throw new Error('Unknown group.');
    const count = n.repeat === 'none' ? 1 : n.occurrences;
    const seriesId = n.repeat === 'none' ? null : uid('series');
    for (let i = 0; i < count; i++) {
      const shift = (d: Date) => {
        const x = new Date(d);
        if (n.repeat === 'weekly') x.setDate(x.getDate() + 7 * i);
        if (n.repeat === 'fortnightly') x.setDate(x.getDate() + 14 * i);
        if (n.repeat === 'monthly') x.setMonth(x.getMonth() + i);
        return x.toISOString();
      };
      db.events.push({
        id: uid('event'),
        org_id: orgId,
        title: n.title.trim(),
        details: n.details.trim() || null,
        location: n.location.trim() || null,
        starts_at: shift(n.startsAt),
        ends_at: n.endsAt ? shift(n.endsAt) : null,
        created_by: DEMO_USER_ID,
        created_at: new Date().toISOString(),
        audience: n.segmentIds.length ? 'segments' : 'everyone',
        series_id: seriesId,
        repeat: n.repeat,
        capacity: n.capacity,
        rsvp_enabled: n.rsvpEnabled,
        segment_ids: [...new Set(n.segmentIds)],
      });
    }
  },
  deleteEvent: (id: string, andFollowing = false) => {
    const target = db.events.find((e) => e.id === id);
    if (!target) return;
    db.events = db.events.filter((e) =>
      andFollowing && target.series_id ? !(e.series_id === target.series_id && e.starts_at >= target.starts_at) : e.id !== id
    );
  },
  setRsvp: (eventId: string, status: RsvpStatus, adults = 1, children = 0) => {
    const e = db.events.find((x) => x.id === eventId);
    if (!e || !e.rsvp_enabled) throw new Error('This event doesn’t take RSVPs.');
    if (status === 'going' && e.capacity !== null) {
      const taken = Object.entries(db.rsvps[eventId] ?? {})
        .filter(([u, a]) => u !== DEMO_USER_ID && a.status === 'going')
        .reduce((n, [, a]) => n + a.adults + a.children, 0);
      if (taken + adults + children > e.capacity) throw new Error('Sorry, this event is full.');
    }
    db.rsvps[eventId] = { ...db.rsvps[eventId], [DEMO_USER_ID]: { status, adults: status === 'no' ? 0 : adults, children: status === 'no' ? 0 : children } };
  },
  withdrawRsvp: (eventId: string) => {
    if (db.rsvps[eventId]) delete db.rsvps[eventId][DEMO_USER_ID];
  },
  rsvpList: (eventId: string): RsvpPerson[] => {
    const e = db.events.find((x) => x.id === eventId);
    const role = e ? myRole(e.org_id) : null;
    if (!e || (role !== 'admin' && role !== 'teacher')) return [];
    const order = { going: 0, maybe: 1, no: 2 };
    return Object.entries(db.rsvps[eventId] ?? {})
      .map(([u, a]) => ({ display_name: db.members.find((m) => m.org_id === e.org_id && m.user_id === u)?.display_name ?? 'Member', ...a }))
      .sort((a, b) => order[a.status] - order[b.status] || a.display_name.localeCompare(b.display_name));
  },

  // Notices: the same visibility rules as the database. Due scheduled
  // notices go out whenever the feed is read (the database uses pg_cron).
  announcements: (orgId: string): Notice[] => {
    publishDue();
    const isAdmin = myRole(orgId) === 'admin';
    const mine = mySegmentIds(orgId);
    return db.announcements
      .filter((a) => a.org_id === orgId && a.status === 'sent')
      .filter((a) => isAdmin || a.audience === 'everyone' || a.segment_ids.some((id) => mine.includes(id)))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || (b.published_at ?? '').localeCompare(a.published_at ?? ''))
      .map((a) => ({ ...a, segment_ids: [...a.segment_ids], read: db.reads.has(a.id) }));
  },
  scheduledAnnouncements: (orgId: string): Notice[] => {
    publishDue();
    if (myRole(orgId) !== 'admin') return [];
    return db.announcements
      .filter((a) => a.org_id === orgId && a.status === 'scheduled')
      .sort((a, b) => a.send_at.localeCompare(b.send_at))
      .map((a) => ({ ...a, segment_ids: [...a.segment_ids], read: false }));
  },
  addAnnouncement: (orgId: string, n: NewNotice) => {
    if (myRole(orgId) !== 'admin') throw new Error('Only an admin can post notices.');
    if (n.segmentIds.some((id) => db.segments.find((s) => s.id === id)?.org_id !== orgId)) throw new Error('Unknown group.');
    const now = new Date();
    const goesNow = !n.sendAt || n.sendAt.getTime() <= now.getTime() + 60000;
    const sendAt = (goesNow ? now : n.sendAt!).toISOString();
    const a = {
      id: uid('notice'),
      org_id: orgId,
      title: n.title.trim(),
      body: n.body.trim(),
      pinned: n.pinned,
      author_name: db.profile.display_name,
      created_by: DEMO_USER_ID,
      created_at: now.toISOString(),
      audience: n.segmentIds.length ? ('segments' as const) : ('everyone' as const),
      status: goesNow ? ('sent' as const) : ('scheduled' as const),
      send_at: sendAt,
      published_at: goesNow ? now.toISOString() : null,
      repeat: n.repeat,
      push: true,
      segment_ids: [...new Set(n.segmentIds)],
    };
    db.announcements.push(a);
    db.otherReads[a.id] = 0;
    if (goesNow) scheduleNext(a);
    return copy(a);
  },
  markRead: (ids: string[]) => {
    for (const id of ids) db.reads.add(id);
  },
  readStats: (orgId: string): ReadStats => {
    if (myRole(orgId) !== 'admin') return {};
    const orgMembers = db.members.filter((m) => m.org_id === orgId);
    return Object.fromEntries(
      db.announcements
        .filter((a) => a.org_id === orgId && a.status === 'sent')
        .map((a) => {
          const audience =
            a.audience === 'everyone'
              ? orgMembers.length
              : new Set(db.segmentMembers.filter(([s]) => a.segment_ids.includes(s)).map(([, m]) => m)).size;
          const reads = Math.min(audience, (db.otherReads[a.id] ?? 0) + (db.reads.has(a.id) ? 1 : 0));
          return [a.id, { audience, reads }];
        })
    );
  },
  deleteAnnouncement: (id: string) => {
    db.announcements = db.announcements.filter((a) => a.id !== id);
  },
};
