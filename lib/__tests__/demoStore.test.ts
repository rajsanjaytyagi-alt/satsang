import { demo, DEMO_USER_ID, resetDemo } from '@/lib/demo/store';

const CID = 'demo-community';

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
    demo.renameSelf('Priya S');
    expect(demo.profile().display_name).toBe('Priya S');
    expect(demo.memberships()[0].member.display_name).toBe('Priya S');
  });
});
