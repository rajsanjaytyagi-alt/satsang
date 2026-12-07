-- Satsang platform: initial schema.
--
-- A faith-neutral, multi-organisation platform. Each temple, gurdwara,
-- mosque, church or community group is an `org`; people join orgs through
-- `memberships`. See docs/platform-plan.md.
--
-- Principles (see docs/privacy-and-legal.md):
--   * Row-Level Security on every table; policies are `to authenticated`, so
--     signed-out reads return nothing.
--   * Strict org isolation: org data is visible only to that org's members.
--   * Journal entries are readable only by their writer. No role, not even an
--     org admin or a platform admin, can read someone else's journal.
--   * Platform admins (the people running the platform) are a separate table,
--     never a role inside an org. They can create orgs; they get no blanket
--     read access to org content.
--   * Prayer requests are an optional feature per org (off by default).
--     'leaders' ones are hidden from plain members; the author of an
--     'anonymous' one is never sent to other members (the author_id column
--     isn't selectable; the feed comes from an RPC that masks it).
--   * Multi-step or privileged changes go through security definer RPCs that
--     check the caller's role.
--
-- Roles inside an org:
--   admin   — runs the org: settings, members, segments, invites, broadcasts
--   teacher — class leader: events, and sees leaders-only prayer requests
--   member  — everyone else
-- "Leaders" below means admins and teachers.

-- Helpers live in a schema the API doesn't expose.
create schema if not exists private;

----------------------------------------------------------------------------
-- Tables
----------------------------------------------------------------------------

-- Faiths and traditions are data, not code: adding one is an insert.
create table traditions (
  slug text primary key check (slug ~ '^[a-z][a-z0-9-]{1,30}$'),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  sort_order integer not null default 100
);
insert into traditions (slug, name, sort_order) values
  ('hindu', 'Hindu', 10),
  ('sikh', 'Sikh', 20);

create table platform_admins (
  user_id uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  locale text not null default 'en' check (locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  created_at timestamptz not null default now()
);

create table orgs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 3 and 80),
  tradition text not null references traditions on update cascade,
  kind text not null default 'temple'
    check (kind in ('temple', 'gurdwara', 'mosque', 'church', 'centre', 'community')),
  suburb text check (char_length(suburb) <= 80),
  join_code text not null unique check (join_code ~ '^[A-Z0-9]{6,12}$'),
  prayer_requests_enabled boolean not null default false,
  status text not null default 'pilot' check (status in ('pilot', 'active', 'suspended')),
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create index orgs_tradition_idx on orgs (tradition);

create table memberships (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  role text not null default 'member' check (role in ('admin', 'teacher', 'member')),
  created_at timestamptz not null default now(),
  unique (org_id, user_id)
);
create index memberships_user_idx on memberships (user_id);

-- Groups within an org that broadcasts can target (Youth, Seniors,
-- Volunteers…). 'open' ones members join themselves; 'assigned' ones only
-- admins can add people to.
create table segments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  kind text not null default 'open' check (kind in ('open', 'assigned')),
  created_at timestamptz not null default now(),
  unique (org_id, name)
);

create table segment_members (
  segment_id uuid not null references segments on delete cascade,
  membership_id uuid not null references memberships on delete cascade,
  created_at timestamptz not null default now(),
  primary key (segment_id, membership_id)
);
create index segment_members_membership_idx on segment_members (membership_id);

-- Extra join codes on top of the org's permanent one: for a one-off event,
-- with an optional expiry and use limit, and revocable.
create table invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs on delete cascade,
  code text not null unique check (code ~ '^[A-Z0-9]{6,12}$'),
  label text check (char_length(label) <= 80),
  expires_at timestamptz,
  max_uses integer check (max_uses is null or max_uses > 0),
  uses integer not null default 0 check (uses >= 0),
  revoked_at timestamptz,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create index invites_org_idx on invites (org_id);

create table journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 10000),
  verse_ref text check (verse_ref ~ '^\d{1,2}\.\d{1,3}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index journal_entries_user_idx on journal_entries (user_id, created_at desc);

create table prayer_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs on delete cascade,
  author_id uuid not null default auth.uid() references auth.users on delete cascade,
  author_name text,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  visibility text not null default 'leaders' check (visibility in ('group', 'leaders', 'anonymous')),
  prayer_count integer not null default 0 check (prayer_count >= 0),
  answered_at timestamptz,
  created_at timestamptz not null default now()
);
create index prayer_requests_org_idx on prayer_requests (org_id, created_at desc);
create index prayer_requests_author_idx on prayer_requests (author_id);

-- Who has said they're praying for a request (so each person counts once).
create table request_prayers (
  request_id uuid not null references prayer_requests on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (request_id, user_id)
);
create index request_prayers_user_idx on request_prayers (user_id);

create table events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  details text check (char_length(details) <= 2000),
  location text check (char_length(location) <= 200),
  starts_at timestamptz not null,
  ends_at timestamptz,
  created_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at)
);
create index events_org_idx on events (org_id, starts_at);
create index events_created_by_idx on events (created_by);

create table announcements (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  pinned boolean not null default false,
  author_name text,
  created_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create index announcements_org_idx on announcements (org_id, created_at desc);
create index announcements_created_by_idx on announcements (created_by);

create table push_tokens (
  token text primary key,
  user_id uuid not null references auth.users on delete cascade,
  platform text check (platform in ('ios', 'android', 'web')),
  notify_announcements boolean not null default true,
  notify_events boolean not null default true,
  notify_requests boolean not null default true,
  updated_at timestamptz not null default now()
);
create index push_tokens_user_idx on push_tokens (user_id);

create table feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid() references auth.users on delete set null,
  message text not null check (char_length(btrim(message)) between 1 and 2000),
  context jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index feedback_user_idx on feedback (user_id);

----------------------------------------------------------------------------
-- Helpers
----------------------------------------------------------------------------

create function private.is_member_of(target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships where org_id = target and user_id = (select auth.uid()));
$$;

create function private.has_role(target uuid, roles text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from memberships
    where org_id = target and user_id = (select auth.uid()) and role = any (roles)
  );
$$;

create function private.my_name_in(target uuid) returns text
language sql stable security definer set search_path = public as $$
  select display_name from memberships where org_id = target and user_id = (select auth.uid());
$$;

create function private.is_platform_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from platform_admins where user_id = (select auth.uid()));
$$;

create function private.segment_org(target uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select org_id from segments where id = target;
$$;

create function private.segment_is_open(target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select kind = 'open' from segments where id = target), false);
$$;

create function private.is_my_membership(target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships where id = target and user_id = (select auth.uid()));
$$;

create function private.membership_org(target uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select org_id from memberships where id = target;
$$;

create function private.requests_enabled(target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select prayer_requests_enabled from orgs where id = target), false);
$$;

revoke all on schema private from public;
grant usage on schema private to authenticated;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

----------------------------------------------------------------------------
-- Triggers
----------------------------------------------------------------------------

-- A profile for every new account, named from the sign-up form.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, display_name)
  values (
    new.id,
    left(coalesce(nullif(btrim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1), 'Friend'), 80)
  );
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger journal_touch before update on journal_entries
  for each row execute function private.touch_updated_at();

-- Requests: the server sets who posted and the counters, never the client.
create function private.prepare_request() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.author_id := (select auth.uid());
  new.author_name := case when new.visibility = 'anonymous' then null else private.my_name_in(new.org_id) end;
  new.prayer_count := 0;
  new.answered_at := null;
  new.created_at := now();
  return new;
end;
$$;
create trigger prayer_requests_prepare before insert on prayer_requests
  for each row execute function private.prepare_request();

create function private.prepare_announcement() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_by := (select auth.uid());
  new.author_name := private.my_name_in(new.org_id);
  return new;
end;
$$;
create trigger announcements_prepare before insert on announcements
  for each row execute function private.prepare_announcement();

create function private.prepare_event() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_by := (select auth.uid());
  return new;
end;
$$;
create trigger events_prepare before insert on events
  for each row execute function private.prepare_event();

----------------------------------------------------------------------------
-- Row-Level Security
----------------------------------------------------------------------------

alter table traditions enable row level security;
alter table platform_admins enable row level security;
alter table profiles enable row level security;
alter table orgs enable row level security;
alter table memberships enable row level security;
alter table segments enable row level security;
alter table segment_members enable row level security;
alter table invites enable row level security;
alter table journal_entries enable row level security;
alter table prayer_requests enable row level security;
alter table request_prayers enable row level security;
alter table events enable row level security;
alter table announcements enable row level security;
alter table push_tokens enable row level security;
alter table feedback enable row level security;

-- Nothing here is for signed-out visitors.
revoke all on all tables in schema public from anon;

-- Traditions: a read-only list for everyone signed in.
create policy "read traditions" on traditions for select to authenticated using (true);
revoke insert, update, delete on traditions from authenticated;

-- Platform admins: you can see whether you are one; changes are made by hand
-- in the Supabase dashboard.
create policy "read own platform admin row" on platform_admins for select to authenticated
  using (user_id = (select auth.uid()));
revoke insert, update, delete on platform_admins from authenticated;

-- Profiles: your own only. Names change through update_my_name().
create policy "read own profile" on profiles for select to authenticated using (id = (select auth.uid()));
revoke insert, delete on profiles from authenticated;
revoke update on profiles from authenticated;
grant update (locale) on profiles to authenticated;
create policy "update own locale" on profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Orgs: members see theirs; admins edit the basics. Created via RPC by a
-- platform admin.
create policy "members read org" on orgs for select to authenticated using (private.is_member_of(id));
create policy "admins edit org" on orgs for update to authenticated
  using (private.has_role(id, array['admin'])) with check (private.has_role(id, array['admin']));
revoke insert, delete on orgs from authenticated;
revoke update on orgs from authenticated;
grant update (name, suburb, prayer_requests_enabled) on orgs to authenticated;

-- Memberships: visible to fellow members. Changes only through RPCs.
create policy "members read members" on memberships for select to authenticated using (private.is_member_of(org_id));
revoke insert, update, delete on memberships from authenticated;

-- Segments: members see their org's segments; admins manage them.
create policy "members read segments" on segments for select to authenticated using (private.is_member_of(org_id));
create policy "admins add segments" on segments for insert to authenticated
  with check (private.has_role(org_id, array['admin']));
create policy "admins edit segments" on segments for update to authenticated
  using (private.has_role(org_id, array['admin'])) with check (private.has_role(org_id, array['admin']));
create policy "admins remove segments" on segments for delete to authenticated
  using (private.has_role(org_id, array['admin']));
revoke update on segments from authenticated;
grant update (name, kind) on segments to authenticated;

-- Segment members: you see your own; admins see and manage everyone's in
-- their org. You can join or leave an open segment yourself.
create policy "read segment members" on segment_members for select to authenticated using (
  private.is_my_membership(membership_id) or private.has_role(private.segment_org(segment_id), array['admin'])
);
create policy "join segments" on segment_members for insert to authenticated with check (
  private.membership_org(membership_id) = private.segment_org(segment_id)
  and (
    (private.is_my_membership(membership_id) and private.segment_is_open(segment_id))
    or private.has_role(private.segment_org(segment_id), array['admin'])
  )
);
create policy "leave segments" on segment_members for delete to authenticated using (
  private.is_my_membership(membership_id) or private.has_role(private.segment_org(segment_id), array['admin'])
);
revoke update on segment_members from authenticated;

-- Invites: admins only. Created through create_invite(), revoked by update.
create policy "admins read invites" on invites for select to authenticated using (private.has_role(org_id, array['admin']));
create policy "admins revoke invites" on invites for update to authenticated
  using (private.has_role(org_id, array['admin'])) with check (private.has_role(org_id, array['admin']));
revoke insert, delete on invites from authenticated;
revoke update on invites from authenticated;
grant update (revoked_at) on invites to authenticated;

-- Journal: the writer, and no one else, for everything.
create policy "own journal" on journal_entries for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Prayer requests. author_id is never selectable directly; the feed comes
-- from list_prayer_requests(), which masks anonymous authors. New requests
-- only where the org has the feature turned on.
create policy "members read visible requests" on prayer_requests for select to authenticated using (
  private.is_member_of(org_id)
  and (visibility <> 'leaders' or author_id = (select auth.uid()) or private.has_role(org_id, array['admin', 'teacher']))
);
create policy "members post requests" on prayer_requests for insert to authenticated
  with check (private.is_member_of(org_id) and private.requests_enabled(org_id));
create policy "authors mark answered" on prayer_requests for update to authenticated
  using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
create policy "authors and leaders remove requests" on prayer_requests for delete to authenticated
  using (author_id = (select auth.uid()) or private.has_role(org_id, array['admin', 'teacher']));
revoke select, update on prayer_requests from authenticated;
grant select (id, org_id, author_name, body, visibility, prayer_count, answered_at, created_at) on prayer_requests to authenticated;
grant update (answered_at) on prayer_requests to authenticated;

-- Prayers: your own; added through pray_for_request().
create policy "own prayers" on request_prayers for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on request_prayers from authenticated;

-- Events: members read; leaders (admins and teachers) write.
create policy "members read events" on events for select to authenticated using (private.is_member_of(org_id));
create policy "leaders add events" on events for insert to authenticated
  with check (private.has_role(org_id, array['admin', 'teacher']));
create policy "leaders edit events" on events for update to authenticated
  using (private.has_role(org_id, array['admin', 'teacher'])) with check (private.has_role(org_id, array['admin', 'teacher']));
create policy "leaders remove events" on events for delete to authenticated
  using (private.has_role(org_id, array['admin', 'teacher']));

-- Announcements are org-wide broadcasts: members read; admins write.
create policy "members read announcements" on announcements for select to authenticated using (private.is_member_of(org_id));
create policy "admins post announcements" on announcements for insert to authenticated
  with check (private.has_role(org_id, array['admin']));
create policy "admins edit announcements" on announcements for update to authenticated
  using (private.has_role(org_id, array['admin'])) with check (private.has_role(org_id, array['admin']));
create policy "admins remove announcements" on announcements for delete to authenticated
  using (private.has_role(org_id, array['admin']));

-- Push tokens: your own device rows; registered through register_push_token().
create policy "own push tokens" on push_tokens for select to authenticated using (user_id = (select auth.uid()));
create policy "update own push tokens" on push_tokens for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "remove own push tokens" on push_tokens for delete to authenticated using (user_id = (select auth.uid()));
revoke insert on push_tokens from authenticated;

-- Feedback: write-only from the app.
create policy "send feedback" on feedback for insert to authenticated with check (user_id = (select auth.uid()));
revoke select, update, delete on feedback from authenticated;

----------------------------------------------------------------------------
-- RPCs
----------------------------------------------------------------------------

create function private.new_code() returns text language plpgsql as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- no 0/O or 1/I
  candidate text;
begin
  loop
    candidate := '';
    for i in 1..7 loop
      candidate := candidate || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.orgs o where o.join_code = candidate)
          and not exists (select 1 from public.invites v where v.code = candidate);
  end loop;
  return candidate;
end;
$$;

-- Platform admins set up each org (concierge onboarding) and become its
-- first admin; they can hand over by making someone else admin and leaving.
create function create_org(org_name text, org_tradition text, org_kind text default 'temple', org_suburb text default null)
returns orgs language plpgsql security definer set search_path = public, private as $$
declare
  me uuid := (select auth.uid());
  created orgs;
begin
  if me is null then raise exception 'Not signed in'; end if;
  if not private.is_platform_admin() then raise exception 'Only the platform team can create organisations'; end if;
  insert into orgs (name, tradition, kind, suburb, join_code, created_by)
  values (btrim(org_name), org_tradition, org_kind, nullif(btrim(org_suburb), ''), private.new_code(), me)
  returning * into created;
  insert into memberships (org_id, user_id, display_name, role)
  select created.id, me, p.display_name, 'admin' from profiles p where p.id = me;
  return created;
end;
$$;

-- Join with the org's permanent code or a live invite code.
create function join_org(code text) returns orgs
language plpgsql security definer set search_path = public as $$
declare
  me uuid := (select auth.uid());
  clean text := upper(btrim(code));
  target orgs;
  inv invites;
  added integer;
begin
  if me is null then raise exception 'Not signed in'; end if;
  select * into target from orgs where join_code = clean;
  if target.id is null then
    select * into inv from invites i where i.code = clean for update;
    if inv.id is null
       or inv.revoked_at is not null
       or (inv.expires_at is not null and inv.expires_at < now())
       or (inv.max_uses is not null and inv.uses >= inv.max_uses) then
      raise exception 'That code isn''t valid';
    end if;
    select * into target from orgs where id = inv.org_id;
  end if;
  if target.status = 'suspended' then raise exception 'That code isn''t valid'; end if;
  insert into memberships (org_id, user_id, display_name, role)
  select target.id, me, p.display_name, 'member' from profiles p where p.id = me
  on conflict (org_id, user_id) do nothing;
  get diagnostics added = row_count;
  if inv.id is not null and added > 0 then
    update invites set uses = uses + 1 where id = inv.id;
  end if;
  return target;
end;
$$;

create function create_invite(target_org_id uuid, invite_label text default null, valid_days integer default null, use_limit integer default null)
returns invites language plpgsql security definer set search_path = public, private as $$
declare
  created invites;
begin
  if not private.has_role(target_org_id, array['admin']) then raise exception 'Only an admin can create invites'; end if;
  if valid_days is not null and valid_days not between 1 and 365 then raise exception 'Invites last 1 to 365 days'; end if;
  insert into invites (org_id, code, label, expires_at, max_uses, created_by)
  values (
    target_org_id, private.new_code(), nullif(btrim(invite_label), ''),
    case when valid_days is null then null else now() + make_interval(days => valid_days) end,
    use_limit, (select auth.uid())
  )
  returning * into created;
  return created;
end;
$$;

-- Leaving removes your requests there. The last admin can't leave while
-- others remain (make someone else admin first); the last member's leaving
-- deletes the org.
create function leave_org(target_org_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := (select auth.uid());
  my_role text;
begin
  select role into my_role from memberships where org_id = target_org_id and user_id = me;
  if my_role is null then raise exception 'You''re not a member there'; end if;
  if my_role = 'admin'
     and not exists (select 1 from memberships where org_id = target_org_id and role = 'admin' and user_id <> me)
     and exists (select 1 from memberships where org_id = target_org_id and user_id <> me) then
    raise exception 'Make someone else an admin before you leave';
  end if;
  delete from prayer_requests where org_id = target_org_id and author_id = me;
  delete from memberships where org_id = target_org_id and user_id = me;
  if not exists (select 1 from memberships where org_id = target_org_id) then
    delete from orgs where id = target_org_id;
  end if;
end;
$$;

create function set_member_role(target_member_id uuid, new_role text) returns memberships
language plpgsql security definer set search_path = public, private as $$
declare
  target memberships;
begin
  if new_role not in ('admin', 'teacher', 'member') then raise exception 'Unknown role'; end if;
  select * into target from memberships where id = target_member_id;
  if target.id is null or not private.has_role(target.org_id, array['admin']) then
    raise exception 'Only an admin can change roles';
  end if;
  if target.role = 'admin' and new_role <> 'admin'
     and not exists (select 1 from memberships where org_id = target.org_id and role = 'admin' and id <> target.id) then
    raise exception 'An organisation needs at least one admin';
  end if;
  update memberships set role = new_role where id = target.id returning * into target;
  return target;
end;
$$;

-- The feed: requests the caller may see, with anonymous authors masked and
-- whether the caller has prayed for each.
create function list_prayer_requests(target_org_id uuid)
returns table (
  id uuid, org_id uuid, author_id uuid, author_name text, body text, visibility text,
  prayer_count integer, answered_at timestamptz, created_at timestamptz, prayed boolean
)
language sql stable security definer set search_path = public, private as $$
  select r.id, r.org_id,
         case when r.visibility = 'anonymous' and r.author_id <> (select auth.uid()) then null else r.author_id end,
         r.author_name, r.body, r.visibility, r.prayer_count, r.answered_at, r.created_at,
         exists (select 1 from request_prayers p where p.request_id = r.id and p.user_id = (select auth.uid()))
  from prayer_requests r
  where r.org_id = target_org_id
    and private.is_member_of(r.org_id)
    and (r.visibility <> 'leaders' or r.author_id = (select auth.uid()) or private.has_role(r.org_id, array['admin', 'teacher']))
  order by r.created_at desc;
$$;

create function pray_for_request(target_request_id uuid) returns integer
language plpgsql security definer set search_path = public, private as $$
declare
  me uuid := (select auth.uid());
  target prayer_requests;
  added integer;
begin
  select * into target from prayer_requests where id = target_request_id;
  if target.id is null
     or not private.is_member_of(target.org_id)
     or (target.visibility = 'leaders' and target.author_id <> me and not private.has_role(target.org_id, array['admin', 'teacher'])) then
    raise exception 'Request not found';
  end if;
  insert into request_prayers (request_id, user_id) values (target.id, me) on conflict do nothing;
  get diagnostics added = row_count;
  update prayer_requests set prayer_count = prayer_count + added where id = target.id returning prayer_count into added;
  return added;
end;
$$;

create function update_my_name(new_name text) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := (select auth.uid());
  clean text := btrim(new_name);
begin
  if me is null then raise exception 'Not signed in'; end if;
  if char_length(clean) not between 1 and 80 then raise exception 'Names are 1 to 80 characters'; end if;
  update profiles set display_name = clean where id = me;
  update memberships set display_name = clean where user_id = me;
end;
$$;

create function register_push_token(device_token text, device_platform text) returns push_tokens
language plpgsql security definer set search_path = public as $$
declare
  me uuid := (select auth.uid());
  row push_tokens;
begin
  if me is null then raise exception 'Not signed in'; end if;
  -- A shared phone moves to whoever signed in last.
  insert into push_tokens (token, user_id, platform) values (device_token, me, device_platform)
  on conflict (token) do update set user_id = me, platform = excluded.platform, updated_at = now()
  returning * into row;
  return row;
end;
$$;

-- Account deletion (App Store guideline 5.1.1(v); APP 11). Deletes the
-- login, which cascades to profile, journal, requests, prayers, memberships
-- and push tokens. An org where the caller is the only admin is deleted
-- too; each such org's name must be passed to confirm.
create function delete_my_account(confirm_names text[] default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := (select auth.uid());
  sole orgs;
begin
  if me is null then raise exception 'Not signed in'; end if;
  for sole in
    select o.* from orgs o
    join memberships m on m.org_id = o.id and m.user_id = me and m.role = 'admin'
    where not exists (select 1 from memberships x where x.org_id = o.id and x.role = 'admin' and x.user_id <> me)
  loop
    if not (sole.name = any (coalesce(confirm_names, array[]::text[]))) then
      raise exception 'Confirm deleting %, which has no other admin', sole.name;
    end if;
    delete from orgs where id = sole.id;
  end loop;
  delete from auth.users where id = me;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'create_org(text, text, text, text)', 'join_org(text)', 'create_invite(uuid, text, integer, integer)',
    'leave_org(uuid)', 'set_member_role(uuid, text)', 'list_prayer_requests(uuid)', 'pray_for_request(uuid)',
    'update_my_name(text)', 'register_push_token(text, text)', 'delete_my_account(text[])'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

----------------------------------------------------------------------------
-- Live updates
----------------------------------------------------------------------------

-- prayer_requests is deliberately left out: realtime payloads carry whole
-- rows, which would reveal who posted an anonymous request. The app reloads
-- requests when the tab is opened or pulled to refresh instead.
alter publication supabase_realtime add table memberships, events, announcements;
