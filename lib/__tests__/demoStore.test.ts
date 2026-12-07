import type { NewEvent } from '@/lib/data/events';
import { demo, DEMO_GURDWARA_ID, DEMO_TEMPLE_ID, DEMO_USER_ID, resetDemo } from '@/lib/demo/store';

const CID = DEMO_TEMPLE_ID;

const newEvent = (over: Partial<NewEvent> = {}): NewEvent => ({
  title: 'Event',
  startsAt: new Date(Date.now() + 86400000),
  endsAt: null,
  location: '',
  details: '',
  segmentIds: [],
  repeat: 'none',
  occurrences: 1,
  capacity: null,
  rsvpEnabled: true,
  ...over,
});

beforeEach(resetDemo);

describe('demo store mirrors the database rules', () => {
  it('admins see leaders-only requests; members do not', () => {
    expect(demo.requests(CID).some((r) => r.visibility === 'leaders')).toBe(true);
    const me = demo.members(CID).find((m) => m.user_id === DEMO_USER_ID)!;
    demo.setMemberRole(me.id, 'member');
    expect(demo.requests(CID).some((r) => r.visibility === 'leaders')).toBe(false);
  });

  it('hides who posted anonymous requests, except from the author', () => {
    for (const r of demo.requests(CID).filter((x) => x.visibility === 'anonymous')) {
      expect(r.author_id).toBeNull();
      expect(r.author_name).toBeNull();
    }
    demo.addRequest(CID, 'Mine', 'anonymous');
    const mine = demo.requests(CID).find((r) => r.body === 'Mine')!;
    expect(mine.author_id).toBe(DEMO_USER_ID);
    expect(mine.author_name).toBeNull();
  });

  it('counts each prayer once', () => {
    const r = demo.requests(CID)[0];
    expect(demo.prayFor(r.id)).toBe(r.prayer_count + 1);
    expect(demo.prayFor(r.id)).toBe(r.prayer_count + 1);
    expect(demo.requests(CID).find((x) => x.id === r.id)?.prayed).toBe(true);
  });

  it('journal entries are added newest first and can be deleted', () => {
    const entry = demo.addJournal('  Grateful today  ', '2.47');
    expect(demo.journal()[0]).toMatchObject({ body: 'Grateful today', verse_ref: '2.47' });
    demo.deleteJournal(entry.id);
    expect(demo.journal().some((j) => j.id === entry.id)).toBe(false);
  });

  it('renaming updates the profile and memberships', () => {
    demo.renameSelf('Simran A');
    expect(demo.profile().display_name).toBe('Simran A');
    expect(demo.memberships()[0].member.display_name).toBe('Simran A');
  });

  it('has a demo temple and a demo gurdwara, each labelled demo', () => {
    const orgs = demo.memberships().map((m) => m.org);
    expect(orgs.map((o) => o.tradition).sort()).toEqual(['hindu', 'sikh']);
    for (const o of orgs) expect(o.name).toMatch(/\(demo\)/);
  });

  it('keeps each org’s data separate', () => {
    const templeTitles = demo.events(DEMO_TEMPLE_ID).map((e) => e.org_id);
    expect(new Set(templeTitles)).toEqual(new Set([DEMO_TEMPLE_ID]));
    expect(demo.announcements(DEMO_GURDWARA_ID).every((a) => a.org_id === DEMO_GURDWARA_ID)).toBe(true);
    expect(demo.requests(DEMO_GURDWARA_ID)).toHaveLength(0);
  });

  it('refuses prayer requests where the org has them turned off', () => {
    expect(() => demo.addRequest(DEMO_GURDWARA_ID, 'Hello', 'group')).toThrow();
    demo.updateOrg(DEMO_GURDWARA_ID, { prayer_requests_enabled: true });
    expect(() => demo.addRequest(DEMO_GURDWARA_ID, 'Hello', 'group')).not.toThrow();
  });

  it('lets members join open groups but not admin-assigned ones', () => {
    const me = demo.members(DEMO_TEMPLE_ID).find((m) => m.user_id === DEMO_USER_ID)!;
    demo.setMemberRole(me.id, 'member');
    const youth = demo.segments(DEMO_TEMPLE_ID).find((s) => s.name === 'Youth')!;
    const committee = demo.segments(DEMO_TEMPLE_ID).find((s) => s.kind === 'assigned')!;
    demo.joinSegment(youth.id, me.id);
    expect(demo.segmentIdsFor(me.id)).toContain(youth.id);
    demo.leaveSegment(committee.id, me.id);
    expect(() => demo.joinSegment(committee.id, me.id)).toThrow();
  });

  it('only admins post notices; teachers can still add events', () => {
    const me = demo.members(DEMO_TEMPLE_ID).find((m) => m.user_id === DEMO_USER_ID)!;
    demo.setMemberRole(me.id, 'teacher');
    expect(() => demo.addAnnouncement(DEMO_TEMPLE_ID, { title: 'Hi', body: 'There', segmentIds: [], sendAt: null, repeat: 'none', pinned: false })).toThrow();
    expect(() => demo.addEvent(DEMO_TEMPLE_ID, newEvent({ title: 'Class' }))).not.toThrow();
  });

  it('shows group notices only to people in that group, but admins see all', () => {
    const youthNotice = (n: { title: string }) => n.title === 'Youth bhajan night';
    expect(demo.announcements(DEMO_TEMPLE_ID).some(youthNotice)).toBe(true); // admin
    const me = demo.members(DEMO_TEMPLE_ID).find((m) => m.user_id === DEMO_USER_ID)!;
    demo.setMemberRole(me.id, 'member');
    expect(demo.announcements(DEMO_TEMPLE_ID).some(youthNotice)).toBe(false);
    const youth = demo.segments(DEMO_TEMPLE_ID).find((s) => s.name === 'Youth')!;
    demo.joinSegment(youth.id, me.id);
    expect(demo.announcements(DEMO_TEMPLE_ID).some(youthNotice)).toBe(true);
  });

  it('holds scheduled notices back from the feed, and repeats weekly ones', () => {
    const later = new Date(Date.now() + 2 * 86400000);
    demo.addAnnouncement(DEMO_TEMPLE_ID, { title: 'Later', body: 'x', segmentIds: [], sendAt: later, repeat: 'none', pinned: false });
    expect(demo.announcements(DEMO_TEMPLE_ID).some((n) => n.title === 'Later')).toBe(false);
    expect(demo.scheduledAnnouncements(DEMO_TEMPLE_ID).some((n) => n.title === 'Later')).toBe(true);
    demo.addAnnouncement(DEMO_TEMPLE_ID, { title: 'Weekly', body: 'x', segmentIds: [], sendAt: null, repeat: 'weekly', pinned: false });
    expect(demo.announcements(DEMO_TEMPLE_ID).some((n) => n.title === 'Weekly')).toBe(true);
    expect(demo.scheduledAnnouncements(DEMO_TEMPLE_ID).filter((n) => n.title === 'Weekly')).toHaveLength(1);
  });

  it('counts reads for admins', () => {
    const fresh = demo.announcements(DEMO_TEMPLE_ID).find((n) => !n.read)!;
    const before = demo.readStats(DEMO_TEMPLE_ID)[fresh.id].reads;
    demo.markRead([fresh.id]);
    expect(demo.readStats(DEMO_TEMPLE_ID)[fresh.id].reads).toBe(before + 1);
    expect(demo.announcements(DEMO_TEMPLE_ID).find((n) => n.id === fresh.id)?.read).toBe(true);
  });

  it('creates every date of a repeating event, and removes "this and following"', () => {
    demo.addEvent(DEMO_TEMPLE_ID, newEvent({ title: 'Havan', repeat: 'fortnightly', occurrences: 4 }));
    const havans = demo.events(DEMO_TEMPLE_ID).filter((e) => e.title === 'Havan');
    expect(havans).toHaveLength(4);
    expect(Math.round((Date.parse(havans[1].starts_at) - Date.parse(havans[0].starts_at)) / 86400000)).toBe(14);
    demo.deleteEvent(havans[2].id, true);
    expect(demo.events(DEMO_TEMPLE_ID).filter((e) => e.title === 'Havan')).toHaveLength(2);
  });

  it('counts RSVPs and refuses going beyond capacity', () => {
    demo.addEvent(DEMO_TEMPLE_ID, newEvent({ title: 'Small', capacity: 3 }));
    const small = demo.events(DEMO_TEMPLE_ID).find((e) => e.title === 'Small')!;
    expect(() => demo.setRsvp(small.id, 'going', 2, 2)).toThrow();
    demo.setRsvp(small.id, 'going', 2, 1);
    const after = demo.events(DEMO_TEMPLE_ID).find((e) => e.id === small.id)!;
    expect(after).toMatchObject({ going_people: 3, going_households: 1, my_status: 'going', my_children: 1 });
    demo.withdrawRsvp(small.id);
    expect(demo.events(DEMO_TEMPLE_ID).find((e) => e.id === small.id)?.my_status).toBeNull();
  });

  it('shows group events only to that group, but leaders see all and the RSVP list', () => {
    const youthEvent = (e: { title: string }) => e.title === 'Youth bhajan practice';
    expect(demo.events(DEMO_TEMPLE_ID).some(youthEvent)).toBe(true);
    const dinner = demo.events(DEMO_TEMPLE_ID).find((e) => e.title === 'Diwali dinner')!;
    expect(demo.rsvpList(dinner.id).length).toBeGreaterThan(0);
    const me = demo.members(DEMO_TEMPLE_ID).find((m) => m.user_id === DEMO_USER_ID)!;
    demo.setMemberRole(me.id, 'member');
    expect(demo.events(DEMO_TEMPLE_ID).some(youthEvent)).toBe(false);
    expect(demo.rsvpList(dinner.id)).toHaveLength(0);
  });
});
