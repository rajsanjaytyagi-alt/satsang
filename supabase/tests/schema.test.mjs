// Applies every migration in supabase/migrations, in order, to PGlite
// (Postgres compiled to WASM) with a stub of Supabase's auth schema, then
// exercises RLS and the RPCs as different users. Run with `npm run test:db`.
// Note: a blocked select returns 0 rows rather than an error.
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const migrationsDir = fileURLToPath(new URL('../migrations/', import.meta.url));
const migrations = readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
const db = new PGlite();
let failures = 0;
const ok = (msg) => console.log('  ✓ ' + msg);
const bad = (msg) => { failures++; console.log('  ✗ ' + msg); };
const check = (cond, pass, fail) => (cond ? ok(pass) : bad(fail));

await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}'::jsonb);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create publication supabase_realtime;
  grant usage on schema auth to authenticated, anon;
  grant execute on function auth.uid() to authenticated, anon;
  -- Like Supabase: tables get API privileges as they're created (so a
  -- migration's own revokes take effect), and RLS decides what each role sees.
  grant usage on schema public to authenticated, anon;
  alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
  alter default privileges in schema public grant select on tables to anon;
`);
for (const file of migrations) {
  await db.exec(readFileSync(migrationsDir + file, 'utf8'));
}
console.log(`applied ${migrations.length} migration(s)`);

const A = '00000000-0000-0000-0000-00000000000a'; // admin of O1
const B = '00000000-0000-0000-0000-00000000000b'; // member of O1
const L = '00000000-0000-0000-0000-00000000000c'; // teacher of O1
const X = '00000000-0000-0000-0000-00000000000d'; // outsider, admin of O2
const user = (id, email, name) => `('${id}', '${email}', '${JSON.stringify({ name })}')`;
await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values
  ${user(A, 'a@x.test', 'Asha')}, ${user(B, 'b@x.test', 'Bala')}, ${user(L, 'l@x.test', 'Lata')}, ${user(X, 'x@x.test', '')}`);

async function as(who, sql, params) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${who ?? ''}', false); set role ${who ? 'authenticated' : 'anon'};`);
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec('reset role');
  }
}
async function expectError(who, sql, label, params) {
  try {
    const r = await as(who, sql, params);
    if (/^\s*(update|delete)/i.test(sql) && r.affectedRows === 0) return ok(label + ' (0 rows affected)');
    bad(label + ' — unexpectedly succeeded');
  } catch (e) {
    ok(`${label} (${e.message})`);
  }
}
const rows = async (who, sql, params) => (await as(who, sql, params)).rows;
const one = async (who, sql, params) => (await rows(who, sql, params))[0];
const raw = async (sql, params) => (await db.query(sql, params)).rows;

console.log('profiles');
check((await one(A, `select display_name from profiles`))?.display_name === 'Asha', 'sign-up creates a profile with the sign-up name', 'profile missing');
check((await one(X, `select display_name from profiles`))?.display_name === 'x', 'falls back to the email name', 'no fallback name');
check((await rows(A, `select * from profiles`)).length === 1, 'people see only their own profile', 'other profiles visible');
await expectError(A, `update profiles set display_name = 'Hacked' where id = '${B}'`, 'cannot rename someone else');
await as(A, `select update_my_name('Asha Kumar')`);
check((await one(A, `select display_name from profiles`))?.display_name === 'Asha Kumar', 'update_my_name renames', 'rename failed');
check((await rows(null, `select * from profiles`).catch(() => [])).length === 0, 'signed-out visitors see nothing', 'anon can read profiles');

console.log('platform admins and orgs');
check((await rows(A, `select * from traditions`)).length >= 2, 'traditions are readable', 'no traditions');
await expectError(A, `insert into traditions (slug, name) values ('x-faith', 'X')`, 'traditions can’t be added from the app');
await expectError(A, `select * from create_org('Shanti Mandir', 'hindu')`, 'non–platform admins can’t create orgs');
await expectError(A, `insert into platform_admins (user_id) values ('${A}')`, 'nobody can make themselves a platform admin');
await db.exec(`insert into platform_admins (user_id) values ('${A}'), ('${X}')`);
check((await rows(A, `select * from platform_admins`)).length === 1, 'platform admins see only their own row', 'platform admin list leaked');
const o1 = await one(A, `select * from create_org('Shanti Mandir', 'hindu', 'temple', 'Carrum Downs')`);
const o2 = await one(X, `select * from create_org('Guru Nanak Gurdwara', 'sikh', 'gurdwara')`);
await expectError(A, `select * from create_org('Bad Faith', 'nonexistent')`, 'unknown traditions are refused');
await expectError(A, `select * from create_org('Bad Kind', 'hindu', 'casino')`, 'unknown org kinds are refused');
check(o1?.tradition === 'hindu' && o1?.kind === 'temple' && o1?.prayer_requests_enabled === false, 'created with tradition, kind, and prayer requests off', 'org fields wrong');
check(/^[A-Z0-9]{7}$/.test(o1?.join_code ?? ''), `created with a join code (${o1?.join_code})`, 'no join code');
check((await one(A, `select role, display_name from memberships where org_id = $1`, [o1.id]))?.role === 'admin', 'creator is admin', 'creator not admin');
check((await rows(A, `select * from orgs where id = $1`, [o2.id])).length === 0, 'a platform admin can’t read other orgs’ data', 'platform admin sees foreign org');
await expectError(A, `insert into orgs (name, join_code) values ('Direct', 'ABCDEFG')`, 'direct org insert blocked');
await expectError(B, `select * from join_org('NOPE123')`, 'wrong code is refused');
await as(B, `select * from join_org($1)`, [o1.join_code.toLowerCase()]);
await as(L, `select * from join_org($1)`, [o1.join_code]);
check((await rows(B, `select * from memberships where org_id = $1`, [o1.id])).length === 3, 'members see fellow members', 'member list wrong');
check((await rows(X, `select * from memberships where org_id = $1`, [o1.id])).length === 0, 'outsiders can’t see who belongs', 'membership leaked');
check((await rows(X, `select * from orgs where id = $1`, [o1.id])).length === 0, 'outsiders can’t see the org', 'org leaked');
await expectError(B, `insert into memberships (org_id, user_id, display_name, role) values ($1, '${B}', 'x', 'admin')`, 'cannot add yourself as admin', [o1.id]);
await expectError(B, `update memberships set role = 'admin' where user_id = '${B}'`, 'member cannot promote self');
const memberL = await one(A, `select id from memberships where user_id = '${L}' and org_id = $1`, [o1.id]);
const memberA = await one(A, `select id from memberships where user_id = '${A}' and org_id = $1`, [o1.id]);
await expectError(B, `select * from set_member_role($1, 'teacher')`, 'member cannot change roles', [memberL.id]);
await as(A, `select * from set_member_role($1, 'teacher')`, [memberL.id]);
ok('admin makes a teacher');
await expectError(A, `select * from set_member_role($1, 'member')`, 'last admin cannot be demoted', [memberA.id]);
await expectError(B, `update orgs set name = 'Renamed' where id = $1`, 'member cannot rename the org', [o1.id]);
await as(A, `update orgs set name = 'Shanti Satsang Sydney' where id = $1`, [o1.id]);
ok('admin renames the org');
await expectError(B, `update orgs set prayer_requests_enabled = true where id = $1`, 'members can’t change org settings', [o1.id]);
await expectError(A, `update orgs set tradition = 'sikh' where id = $1`, 'admins can’t change columns outside the allowed set', [o1.id]);
await expectError(A, `update orgs set status = 'active' where id = $1`, 'admins can’t change the org’s platform status', [o1.id]);

console.log('segments');
const youth = await one(A, `insert into segments (org_id, name, kind) values ($1, 'Youth', 'open') returning *`, [o1.id]);
const vols = await one(A, `insert into segments (org_id, name, kind) values ($1, 'Committee', 'assigned') returning *`, [o1.id]);
await expectError(B, `insert into segments (org_id, name) values ($1, 'My gang')`, 'members can’t create segments', [o1.id]);
await expectError(X, `insert into segments (org_id, name) values ($1, 'Sneaky')`, 'outsiders can’t create segments', [o1.id]);
check((await rows(B, `select * from segments where org_id = $1`, [o1.id])).length === 2, 'members see their org’s segments', 'segments missing');
check((await rows(X, `select * from segments where org_id = $1`, [o1.id])).length === 0, 'outsiders don’t', 'segments leaked');
const memberB = await one(B, `select id from memberships where user_id = '${B}' and org_id = $1`, [o1.id]);
const memberX2 = await one(X, `select id from memberships where user_id = '${X}' and org_id = $1`, [o2.id]);
await as(B, `insert into segment_members (segment_id, membership_id) values ($1, $2)`, [youth.id, memberB.id]);
ok('a member joins an open segment');
await expectError(B, `insert into segment_members (segment_id, membership_id) values ($1, $2)`, 'but not an assigned one', [vols.id, memberB.id]);
await expectError(B, `insert into segment_members (segment_id, membership_id) values ($1, $2)`, 'and can’t add someone else', [youth.id, memberL.id]);
await expectError(X, `insert into segment_members (segment_id, membership_id) values ($1, $2)`, 'another org’s membership can’t be added', [youth.id, memberX2.id]);
await as(A, `insert into segment_members (segment_id, membership_id) values ($1, $2)`, [vols.id, memberL.id]);
ok('admins assign people to assigned segments');
check((await rows(B, `select * from segment_members`)).length === 1, 'members see only their own segment rows', 'segment members leaked');
check((await rows(A, `select * from segment_members`)).length === 2, 'admins see all of their org’s', 'admin missing segment rows');
await as(B, `delete from segment_members where segment_id = $1`, [youth.id]);
check((await rows(A, `select * from segment_members where segment_id = $1`, [youth.id])).length === 0, 'members can leave a segment', 'leave failed');

console.log('invites');
await expectError(B, `select * from create_invite($1, 'Diwali')`, 'members can’t create invites', [o1.id]);
const inv = await one(A, `select * from create_invite($1, 'Diwali night', 7, 1)`, [o1.id]);
check(/^[A-Z0-9]{7}$/.test(inv?.code ?? '') && inv.max_uses === 1, 'admins create an invite with a limit', 'invite wrong');
check((await rows(B, `select * from invites`)).length === 0, 'members can’t list invites', 'invites leaked');
const Q = '00000000-0000-0000-0000-0000000000f1';
const R = '00000000-0000-0000-0000-0000000000f2';
await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values ${user(Q, 'q@x.test', 'Qadir')}, ${user(R, 'r@x.test', 'Rani')}`);
check((await one(Q, `select * from join_org($1)`, [inv.code]))?.id === o1.id, 'an invite code joins the org', 'invite join failed');
check((await raw(`select uses from invites where id = $1`, [inv.id]))[0]?.uses === 1, 'and counts a use', 'use not counted');
await expectError(R, `select * from join_org($1)`, 'a used-up invite is refused', [inv.code]);
const inv2 = await one(A, `select * from create_invite($1)`, [o1.id]);
await as(A, `update invites set revoked_at = now() where id = $1`, [inv2.id]);
await expectError(R, `select * from join_org($1)`, 'a revoked invite is refused', [inv2.code]);
await expectError(A, `update invites set uses = 0 where id = $1`, 'invite use counts can’t be reset', [inv.id]);
await db.exec(`delete from memberships where user_id = '${Q}'`);

console.log('journal');
await as(B, `insert into journal_entries (body, verse_ref) values ('Private thoughts', '2.47')`);
check((await rows(B, `select * from journal_entries`)).length === 1, 'writer reads their journal', 'own journal missing');
check((await rows(A, `select * from journal_entries`)).length === 0, 'an admin cannot read a member’s journal', 'journal leaked to admin');
check((await rows(L, `select * from journal_entries`)).length === 0, 'a teacher cannot read it either', 'journal leaked to teacher');
await expectError(A, `insert into journal_entries (user_id, body) values ('${B}', 'Forged')`, 'cannot write into someone else’s journal');
await expectError(A, `update journal_entries set body = 'Edited' where user_id = '${B}'`, 'cannot edit someone else’s entry');
await expectError(A, `delete from journal_entries where user_id = '${B}'`, 'cannot delete someone else’s entry');
await expectError(B, `insert into journal_entries (body, verse_ref) values ('x', 'not a ref')`, 'verse reference format is checked');

console.log('prayer requests');
await expectError(B, `insert into prayer_requests (org_id, body) values ($1, 'Too early')`, 'no requests while the feature is off', [o1.id]);
await as(A, `update orgs set prayer_requests_enabled = true where id = $1`, [o1.id]);
ok('an admin turns prayer requests on');
await as(B, `insert into prayer_requests (org_id, body, visibility) values ($1, 'For my mother', 'leaders')`, [o1.id]);
await as(B, `insert into prayer_requests (org_id, body, visibility) values ($1, 'A hard week', 'anonymous')`, [o1.id]);
await as(L, `insert into prayer_requests (org_id, body, visibility) values ($1, 'Exams', 'group')`, [o1.id]);
await expectError(X, `insert into prayer_requests (org_id, body) values ($1, 'Spam')`, 'outsiders cannot post', [o1.id]);
await expectError(B, `select author_id from prayer_requests`, 'author_id cannot be selected directly');
const feed = async (who) => rows(who, `select * from list_prayer_requests($1)`, [o1.id]);
check((await feed(A)).length === 3, 'admin sees all three', 'admin feed wrong');
check((await feed(L)).length === 3, 'teacher sees leaders-only requests', 'teacher feed wrong');
// A third member, not a leader, to check what plain members see.
const P = '00000000-0000-0000-0000-00000000000e';
await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values ${user(P, 'p@x.test', 'Priti')}`);
await as(P, `select * from join_org($1)`, [o1.join_code]);
const pFeed = await feed(P);
check(pFeed.length === 2 && !pFeed.some((r) => r.visibility === 'leaders'), 'plain members don’t see leaders-only requests', `member feed: ${pFeed.map((r) => r.visibility)}`);
check((await rows(P, `select id from prayer_requests where visibility = 'leaders'`)).length === 0, 'nor through the table', 'leaders-only leaked via table');
const anonForP = pFeed.find((r) => r.visibility === 'anonymous');
check(anonForP && anonForP.author_id === null && anonForP.author_name === null, 'anonymous author is hidden from others', 'anonymous author leaked');
const anonForB = (await feed(B)).find((r) => r.visibility === 'anonymous');
check(anonForB?.author_id === B, 'but the author still knows it’s theirs', 'author can’t see own anonymous request');
const leadersOwn = (await feed(B)).find((r) => r.visibility === 'leaders');
check(leadersOwn?.author_name === 'Bala', 'named requests carry the poster’s name (set by the server)', 'author name wrong');
check((await feed(X)).length === 0, 'outsiders get an empty feed', 'feed leaked to outsider');

const groupReq = pFeed.find((r) => r.visibility === 'group');
check((await one(P, `select pray_for_request($1) as n`, [groupReq.id])).n === 1, 'praying counts once', 'pray failed');
check((await one(P, `select pray_for_request($1) as n`, [groupReq.id])).n === 1, 'praying again doesn’t double count', 'double counted');
check((await feed(P)).find((r) => r.id === groupReq.id)?.prayed === true, 'feed shows you prayed', 'prayed flag missing');
const leadersReq = leadersOwn;
await expectError(P, `select pray_for_request($1)`, 'cannot pray for a request you can’t see', [leadersReq.id]);
await expectError(P, `update prayer_requests set prayer_count = 999 where id = $1`, 'cannot fake the prayer count', [groupReq.id]);
await expectError(P, `update prayer_requests set answered_at = now() where id = $1`, 'only the author marks answered', [groupReq.id]);
await as(L, `update prayer_requests set answered_at = now() where id = $1`, [groupReq.id]);
ok('author marks their request answered');
await expectError(P, `delete from prayer_requests where id = $1`, 'members cannot remove others’ requests', [groupReq.id]);
await as(L, `delete from prayer_requests where id = $1`, [anonForB.id]);
check((await feed(B)).every((r) => r.id !== anonForB.id), 'leaders can remove any request', 'leader removal failed');

console.log('events and announcements');
await as(L, `insert into events (org_id, title, starts_at) values ($1, 'Kirtan', now() + interval '1 day')`, [o1.id]);
ok('teacher adds an event');
await expectError(P, `insert into events (org_id, title, starts_at) values ($1, 'My party', now())`, 'members cannot add events', [o1.id]);
await expectError(L, `insert into events (org_id, title, starts_at, ends_at) values ($1, 'Backwards', now(), now() - interval '1 hour')`, 'events can’t end before they start', [o1.id]);
check((await rows(P, `select * from events`)).length === 1, 'members see events', 'events missing');
check((await rows(X, `select * from events where org_id = $1`, [o1.id])).length === 0, 'outsiders don’t', 'events leaked');
await expectError(L, `insert into announcements (org_id, title, body) values ($1, 'Teacher notice', 'x')`, 'teachers can’t broadcast to the whole org', [o1.id]);
await as(A, `insert into announcements (org_id, title, body) values ($1, 'Parking', 'Use Park Road')`, [o1.id]);
check((await one(P, `select author_name from announcements`))?.author_name === 'Asha Kumar', 'announcements carry the admin’s name', 'author name missing');
await expectError(P, `insert into announcements (org_id, title, body) values ($1, 'Fake', 'x')`, 'members cannot post announcements', [o1.id]);
await expectError(X, `delete from announcements where org_id = $1`, 'outsiders cannot remove announcements', [o1.id]);

console.log('push tokens and feedback');
await as(P, `select * from register_push_token('ExponentPushToken[p]', 'ios')`);
await as(B, `select * from register_push_token('ExponentPushToken[p]', 'ios')`);
check((await raw(`select user_id from push_tokens where token = 'ExponentPushToken[p]'`))[0]?.user_id === B, 'a shared phone moves to whoever signed in last', 'token not moved');
check((await rows(P, `select * from push_tokens`)).length === 0, 'and the previous person no longer sees it', 'token still visible');
await expectError(B, `insert into push_tokens (token, user_id) values ('t', '${P}')`, 'tokens can’t be inserted directly');
await as(B, `insert into feedback (user_id, message) values ('${B}', 'Button too small')`);
await expectError(B, `select * from feedback`, 'feedback is write-only');

console.log('leaving');
await expectError(A, `select leave_org($1)`, 'last admin can’t leave while others remain', [o1.id]);
const memberP = await one(A, `select id from memberships where user_id = '${P}' and org_id = $1`, [o1.id]);
check(!!memberP, 'admin can see the member to manage', 'member missing');
await as(P, `select leave_org($1)`, [o1.id]);
check((await rows(P, `select * from list_prayer_requests($1)`, [o1.id])).length === 0, 'after leaving, the feed is empty', 'still sees feed');
check((await raw(`select 1 from request_prayers where user_id = $1`, [P])).length === 1, 'prayers stay (they’re anonymous counts)', 'prayers removed');

console.log('account deletion');
await expectError(X, `select delete_my_account()`, 'sole admin must confirm the org name');
await as(B, `select delete_my_account()`);
check((await raw(`select 1 from auth.users where id = $1`, [B])).length === 0, 'a member deletes their own account', 'login still there');
check((await raw(`select 1 from journal_entries where user_id = $1`, [B])).length === 0, 'their journal goes with it', 'journal left behind');
check((await raw(`select 1 from prayer_requests where author_id = $1`, [B])).length === 0, 'and their prayer requests', 'requests left behind');
check((await raw(`select 1 from memberships where user_id = $1`, [B])).length === 0, 'and their memberships', 'membership left behind');
check((await raw(`select user_id from feedback where message = 'Button too small'`))[0]?.user_id === null, 'reports are kept, anonymised', 'feedback not anonymised');
check((await raw(`select 1 from orgs where id = $1`, [o1.id])).length === 1, 'the org carries on', 'org deleted by member');
await as(X, `select delete_my_account(array['Guru Nanak Gurdwara'])`);
check((await raw(`select 1 from orgs where id = $1`, [o2.id])).length === 0, 'sole admin’s org is deleted with them', 'org survived');
check((await raw(`select 1 from orgs where id = $1`, [o1.id])).length === 1, 'other orgs are untouched', 'collateral deletion');

console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
