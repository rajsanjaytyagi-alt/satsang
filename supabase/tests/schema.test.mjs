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

const A = '00000000-0000-0000-0000-00000000000a'; // admin of C1
const B = '00000000-0000-0000-0000-00000000000b'; // member of C1
const L = '00000000-0000-0000-0000-00000000000c'; // leader of C1
const X = '00000000-0000-0000-0000-00000000000d'; // outsider, admin of C2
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

console.log('communities');
const c1 = await one(A, `select * from create_community('Shanti Satsang')`);
const c2 = await one(X, `select * from create_community('Other Mandir')`);
check(/^[A-Z0-9]{7}$/.test(c1?.join_code ?? ''), `created with a join code (${c1?.join_code})`, 'no join code');
check((await one(A, `select role, display_name from community_members where community_id = $1`, [c1.id]))?.role === 'admin', 'creator is admin', 'creator not admin');
await expectError(A, `insert into communities (name, join_code) values ('Direct', 'ABCDEFG')`, 'direct community insert blocked');
await expectError(B, `select * from join_community('NOPE123')`, 'wrong code is refused');
await as(B, `select * from join_community($1)`, [c1.join_code.toLowerCase()]);
await as(L, `select * from join_community($1)`, [c1.join_code]);
check((await rows(B, `select * from community_members where community_id = $1`, [c1.id])).length === 3, 'members see fellow members', 'member list wrong');
check((await rows(X, `select * from community_members where community_id = $1`, [c1.id])).length === 0, 'outsiders can’t see who belongs', 'membership leaked');
check((await rows(X, `select * from communities where id = $1`, [c1.id])).length === 0, 'outsiders can’t see the community', 'community leaked');
await expectError(B, `insert into community_members (community_id, user_id, display_name, role) values ($1, '${B}', 'x', 'admin')`, 'cannot add yourself as admin', [c1.id]);
await expectError(B, `update community_members set role = 'admin' where user_id = '${B}'`, 'member cannot promote self');
const memberL = await one(A, `select id from community_members where user_id = '${L}' and community_id = $1`, [c1.id]);
const memberA = await one(A, `select id from community_members where user_id = '${A}' and community_id = $1`, [c1.id]);
await expectError(B, `select * from set_member_role($1, 'leader')`, 'member cannot change roles', [memberL.id]);
await as(A, `select * from set_member_role($1, 'leader')`, [memberL.id]);
ok('admin makes a leader');
await expectError(A, `select * from set_member_role($1, 'member')`, 'last admin cannot be demoted', [memberA.id]);
await expectError(B, `update communities set name = 'Renamed' where id = $1`, 'member cannot rename the community', [c1.id]);
await as(A, `update communities set name = 'Shanti Satsang Sydney' where id = $1`, [c1.id]);
ok('admin renames the community');

console.log('journal');
await as(B, `insert into journal_entries (body, verse_ref) values ('Private thoughts', '2.47')`);
check((await rows(B, `select * from journal_entries`)).length === 1, 'writer reads their journal', 'own journal missing');
check((await rows(A, `select * from journal_entries`)).length === 0, 'an admin cannot read a member’s journal', 'journal leaked to admin');
check((await rows(L, `select * from journal_entries`)).length === 0, 'a leader cannot read it either', 'journal leaked to leader');
await expectError(A, `insert into journal_entries (user_id, body) values ('${B}', 'Forged')`, 'cannot write into someone else’s journal');
await expectError(A, `update journal_entries set body = 'Edited' where user_id = '${B}'`, 'cannot edit someone else’s entry');
await expectError(A, `delete from journal_entries where user_id = '${B}'`, 'cannot delete someone else’s entry');
await expectError(B, `insert into journal_entries (body, verse_ref) values ('x', 'not a ref')`, 'verse reference format is checked');

console.log('prayer requests');
await as(B, `insert into prayer_requests (community_id, body, visibility) values ($1, 'For my mother', 'leaders')`, [c1.id]);
await as(B, `insert into prayer_requests (community_id, body, visibility) values ($1, 'A hard week', 'anonymous')`, [c1.id]);
await as(L, `insert into prayer_requests (community_id, body, visibility) values ($1, 'Exams', 'group')`, [c1.id]);
await expectError(X, `insert into prayer_requests (community_id, body) values ($1, 'Spam')`, 'outsiders cannot post', [c1.id]);
await expectError(B, `select author_id from prayer_requests`, 'author_id cannot be selected directly');
const feed = async (who) => rows(who, `select * from list_prayer_requests($1)`, [c1.id]);
check((await feed(A)).length === 3, 'admin sees all three', 'admin feed wrong');
check((await feed(L)).length === 3, 'leader sees leaders-only requests', 'leader feed wrong');
// A third member, not a leader, to check what plain members see.
const P = '00000000-0000-0000-0000-00000000000e';
await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values ${user(P, 'p@x.test', 'Priti')}`);
await as(P, `select * from join_community($1)`, [c1.join_code]);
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
await as(L, `insert into events (community_id, title, starts_at) values ($1, 'Kirtan', now() + interval '1 day')`, [c1.id]);
ok('leader adds an event');
await expectError(P, `insert into events (community_id, title, starts_at) values ($1, 'My party', now())`, 'members cannot add events', [c1.id]);
await expectError(L, `insert into events (community_id, title, starts_at, ends_at) values ($1, 'Backwards', now(), now() - interval '1 hour')`, 'events can’t end before they start', [c1.id]);
check((await rows(P, `select * from events`)).length === 1, 'members see events', 'events missing');
check((await rows(X, `select * from events where community_id = $1`, [c1.id])).length === 0, 'outsiders don’t', 'events leaked');
await as(L, `insert into announcements (community_id, title, body) values ($1, 'Parking', 'Use Park Road')`, [c1.id]);
check((await one(P, `select author_name from announcements`))?.author_name === 'Lata', 'announcements carry the leader’s name', 'author name missing');
await expectError(P, `insert into announcements (community_id, title, body) values ($1, 'Fake', 'x')`, 'members cannot post announcements', [c1.id]);
await expectError(X, `delete from announcements where community_id = $1`, 'outsiders cannot remove announcements', [c1.id]);

console.log('push tokens and feedback');
await as(P, `select * from register_push_token('ExponentPushToken[p]', 'ios')`);
await as(B, `select * from register_push_token('ExponentPushToken[p]', 'ios')`);
check((await raw(`select user_id from push_tokens where token = 'ExponentPushToken[p]'`))[0]?.user_id === B, 'a shared phone moves to whoever signed in last', 'token not moved');
check((await rows(P, `select * from push_tokens`)).length === 0, 'and the previous person no longer sees it', 'token still visible');
await expectError(B, `insert into push_tokens (token, user_id) values ('t', '${P}')`, 'tokens can’t be inserted directly');
await as(B, `insert into feedback (user_id, message) values ('${B}', 'Button too small')`);
await expectError(B, `select * from feedback`, 'feedback is write-only');

console.log('leaving');
await expectError(A, `select leave_community($1)`, 'last admin can’t leave while others remain', [c1.id]);
const memberP = await one(A, `select id from community_members where user_id = '${P}' and community_id = $1`, [c1.id]);
check(!!memberP, 'admin can see the member to manage', 'member missing');
await as(P, `select leave_community($1)`, [c1.id]);
check((await rows(P, `select * from list_prayer_requests($1)`, [c1.id])).length === 0, 'after leaving, the feed is empty', 'still sees feed');
check((await raw(`select 1 from request_prayers where user_id = $1`, [P])).length === 1, 'prayers stay (they’re anonymous counts)', 'prayers removed');

console.log('account deletion');
await expectError(X, `select delete_my_account()`, 'sole admin must confirm the community name');
await as(B, `select delete_my_account()`);
check((await raw(`select 1 from auth.users where id = $1`, [B])).length === 0, 'a member deletes their own account', 'login still there');
check((await raw(`select 1 from journal_entries where user_id = $1`, [B])).length === 0, 'their journal goes with it', 'journal left behind');
check((await raw(`select 1 from prayer_requests where author_id = $1`, [B])).length === 0, 'and their prayer requests', 'requests left behind');
check((await raw(`select 1 from community_members where user_id = $1`, [B])).length === 0, 'and their memberships', 'membership left behind');
check((await raw(`select user_id from feedback where message = 'Button too small'`))[0]?.user_id === null, 'reports are kept, anonymised', 'feedback not anonymised');
check((await raw(`select 1 from communities where id = $1`, [c1.id])).length === 1, 'the community carries on', 'community deleted by member');
await as(X, `select delete_my_account(array['Other Mandir'])`);
check((await raw(`select 1 from communities where id = $1`, [c2.id])).length === 0, 'sole admin’s community is deleted with them', 'community survived');
check((await raw(`select 1 from communities where id = $1`, [c1.id])).length === 1, 'other communities are untouched', 'collateral deletion');

console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
