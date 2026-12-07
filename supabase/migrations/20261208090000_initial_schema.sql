-- Satsang: initial schema.
--
-- Principles (see docs/privacy-and-legal.md):
--   * Row-Level Security on every table; policies are `to authenticated`, so
--     signed-out reads return nothing.
--   * Journal entries are readable only by their writer. No role, not even a
--     community admin, can read someone else's journal.
--   * Community data is visible only to that community's members.
--   * Prayer requests: 'leaders' ones are hidden from plain members; the
--     author of an 'anonymous' one is never sent to other members (the
--     author_id column isn't selectable; the feed comes from an RPC that
--     masks it).
--   * Multi-step or privileged changes go through security definer RPCs that
--     check the caller's role.

-- Helpers live in a schema the API doesn't expose.
create schema if not exists private;

----------------------------------------------------------------------------
-- Tables
----------------------------------------------------------------------------

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  created_at timestamptz not null default now()
);

create table communities (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 3 and 80),
  tradition text not null default 'Hindu' check (char_length(tradition) <= 40),
  join_code text not null unique check (join_code ~ '^[A-Z0-9]{6,12}$'),
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);

create table community_members (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references communities on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  role text not null default 'member' check (role in ('admin', 'leader', 'member')),
  created_at timestamptz not null default now(),
  unique (community_id, user_id)
);
create index community_members_user_idx on community_members (user_id);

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
  community_id uuid not null references communities on delete cascade,
  author_id uuid not null default auth.uid() references auth.users on delete cascade,
  author_name text,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  visibility text not null default 'leaders' check (visibility in ('group', 'leaders', 'anonymous')),
  prayer_count integer not null default 0 check (prayer_count >= 0),
  answered_at timestamptz,
  created_at timestamptz not null default now()
);
create index prayer_requests_community_idx on prayer_requests (community_id, created_at desc);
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
  community_id uuid not null references communities on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  details text check (char_length(details) <= 2000),
  location text check (char_length(location) <= 200),
  starts_at timestamptz not null,
  ends_at timestamptz,
  created_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at)
);
create index events_community_idx on events (community_id, starts_at);
create index events_created_by_idx on events (created_by);

create table announcements (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references communities on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  pinned boolean not null default false,
  author_name text,
  created_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create index announcements_community_idx on announcements (community_id, created_at desc);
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
  select exists (select 1 from community_members where community_id = target and user_id = (select auth.uid()));
$$;

create function private.has_role(target uuid, roles text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from community_members
    where community_id = target and user_id = (select auth.uid()) and role = any (roles)
  );
$$;

create function private.my_name_in(target uuid) returns text
language sql stable security definer set search_path = public as $$
  select display_name from community_members where community_id = target and user_id = (select auth.uid());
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
  new.author_name := case when new.visibility = 'anonymous' then null else private.my_name_in(new.community_id) end;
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
  new.author_name := private.my_name_in(new.community_id);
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

alter table profiles enable row level security;
alter table communities enable row level security;
alter table community_members enable row level security;
alter table journal_entries enable row level security;
alter table prayer_requests enable row level security;
alter table request_prayers enable row level security;
alter table events enable row level security;
alter table announcements enable row level security;
alter table push_tokens enable row level security;
alter table feedback enable row level security;

-- Nothing here is for signed-out visitors.
revoke all on all tables in schema public from anon;

-- Profiles: your own only. Names change through update_my_name().
create policy "read own profile" on profiles for select to authenticated using (id = (select auth.uid()));
revoke insert, update, delete on profiles from authenticated;

-- Communities: members see theirs; admins can rename. Created via RPC.
create policy "members read community" on communities for select to authenticated using (private.is_member_of(id));
create policy "admins rename community" on communities for update to authenticated
  using (private.has_role(id, array['admin'])) with check (private.has_role(id, array['admin']));
revoke insert, delete on communities from authenticated;
revoke update on communities from authenticated;
grant update (name) on communities to authenticated;

-- Members: visible to fellow members. Changes only through RPCs.
create policy "members read members" on community_members for select to authenticated using (private.is_member_of(community_id));
revoke insert, update, delete on community_members from authenticated;

-- Journal: the writer, and no one else, for everything.
create policy "own journal" on journal_entries for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Prayer requests. author_id is never selectable directly; the feed comes
-- from list_prayer_requests(), which masks anonymous authors.
create policy "members read visible requests" on prayer_requests for select to authenticated using (
  private.is_member_of(community_id)
  and (visibility <> 'leaders' or author_id = (select auth.uid()) or private.has_role(community_id, array['admin', 'leader']))
);
create policy "members post requests" on prayer_requests for insert to authenticated
  with check (private.is_member_of(community_id));
create policy "authors mark answered" on prayer_requests for update to authenticated
  using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
create policy "authors and leaders remove requests" on prayer_requests for delete to authenticated
  using (author_id = (select auth.uid()) or private.has_role(community_id, array['admin', 'leader']));
revoke select, update on prayer_requests from authenticated;
grant select (id, community_id, author_name, body, visibility, prayer_count, answered_at, created_at) on prayer_requests to authenticated;
grant update (answered_at) on prayer_requests to authenticated;

-- Prayers: your own; added through pray_for_request().
create policy "own prayers" on request_prayers for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on request_prayers from authenticated;

-- Events and announcements: members read; leaders and admins write.
create policy "members read events" on events for select to authenticated using (private.is_member_of(community_id));
create policy "leaders add events" on events for insert to authenticated
  with check (private.has_role(community_id, array['admin', 'leader']));
create policy "leaders edit events" on events for update to authenticated
  using (private.has_role(community_id, array['admin', 'leader'])) with check (private.has_role(community_id, array['admin', 'leader']));
create policy "leaders remove events" on events for delete to authenticated
  using (private.has_role(community_id, array['admin', 'leader']));

create policy "members read announcements" on announcements for select to authenticated using (private.is_member_of(community_id));
create policy "leaders post announcements" on announcements for insert to authenticated
  with check (private.has_role(community_id, array['admin', 'leader']));
create policy "leaders edit announcements" on announcements for update to authenticated
  using (private.has_role(community_id, array['admin', 'leader'])) with check (private.has_role(community_id, array['admin', 'leader']));
create policy "leaders remove announcements" on announcements for delete to authenticated
  using (private.has_role(community_id, array['admin', 'leader']));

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

create function private.new_join_code() returns text language plpgsql as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- no 0/O or 1/I
  code text;
begin
  loop
    code := '';
    for i in 1..7 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.communities where join_code = code);
  end loop;
  return code;
end;
$$;

create function create_community(community_name text, community_tradition text default 'Hindu')
returns communities language plpgsql security definer set search_path = public, private as $$
declare
  me uuid := (select auth.uid());
  created communities;
begin
  if me is null then raise exception 'Not signed in'; end if;
  insert into communities (name, tradition, join_code, created_by)
  values (btrim(community_name), coalesce(nullif(btrim(community_tradition), ''), 'Hindu'), private.new_join_code(), me)
  returning * into created;
  insert into community_members (community_id, user_id, display_name, role)
  select created.id, me, p.display_name, 'admin' from profiles p where p.id = me;
  return created;
end;
$$;

create function join_community(code text) returns communities
language plpgsql security definer set search_path = public as $$
declare
  me uuid := (select auth.uid());
  target communities;
begin
  if me is null then raise exception 'Not signed in'; end if;
  select * into target from communities where join_code = upper(btrim(code));
  if target.id is null then raise exception 'No community has that code'; end if;
  insert into community_members (community_id, user_id, display_name, role)
  select target.id, me, p.display_name, 'member' from profiles p where p.id = me
  on conflict (community_id, user_id) do nothing;
  return target;
end;
$$;

-- Leaving removes your requests there. The last admin can't leave while
-- others remain (make someone else admin first); the last member's leaving
-- deletes the community.
create function leave_community(target_community_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := (select auth.uid());
  my_role text;
begin
  select role into my_role from community_members where community_id = target_community_id and user_id = me;
  if my_role is null then raise exception 'You''re not in that community'; end if;
  if my_role = 'admin'
     and not exists (select 1 from community_members where community_id = target_community_id and role = 'admin' and user_id <> me)
     and exists (select 1 from community_members where community_id = target_community_id and user_id <> me) then
    raise exception 'Make someone else an admin before you leave';
  end if;
  delete from prayer_requests where community_id = target_community_id and author_id = me;
  delete from community_members where community_id = target_community_id and user_id = me;
  if not exists (select 1 from community_members where community_id = target_community_id) then
    delete from communities where id = target_community_id;
  end if;
end;
$$;

create function set_member_role(target_member_id uuid, new_role text) returns community_members
language plpgsql security definer set search_path = public, private as $$
declare
  target community_members;
begin
  if new_role not in ('admin', 'leader', 'member') then raise exception 'Unknown role'; end if;
  select * into target from community_members where id = target_member_id;
  if target.id is null or not private.has_role(target.community_id, array['admin']) then
    raise exception 'Only an admin can change roles';
  end if;
  if target.role = 'admin' and new_role <> 'admin'
     and not exists (select 1 from community_members where community_id = target.community_id and role = 'admin' and id <> target.id) then
    raise exception 'A community needs at least one admin';
  end if;
  update community_members set role = new_role where id = target.id returning * into target;
  return target;
end;
$$;

-- The feed: requests the caller may see, with anonymous authors masked and
-- whether the caller has prayed for each.
create function list_prayer_requests(target_community_id uuid)
returns table (
  id uuid, community_id uuid, author_id uuid, author_name text, body text, visibility text,
  prayer_count integer, answered_at timestamptz, created_at timestamptz, prayed boolean
)
language sql stable security definer set search_path = public, private as $$
  select r.id, r.community_id,
         case when r.visibility = 'anonymous' and r.author_id <> (select auth.uid()) then null else r.author_id end,
         r.author_name, r.body, r.visibility, r.prayer_count, r.answered_at, r.created_at,
         exists (select 1 from request_prayers p where p.request_id = r.id and p.user_id = (select auth.uid()))
  from prayer_requests r
  where r.community_id = target_community_id
    and private.is_member_of(r.community_id)
    and (r.visibility <> 'leaders' or r.author_id = (select auth.uid()) or private.has_role(r.community_id, array['admin', 'leader']))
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
     or not private.is_member_of(target.community_id)
     or (target.visibility = 'leaders' and target.author_id <> me and not private.has_role(target.community_id, array['admin', 'leader'])) then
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
  update community_members set display_name = clean where user_id = me;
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
-- and push tokens. A community where the caller is the only admin is deleted
-- too; each such community's name must be passed to confirm.
create function delete_my_account(confirm_names text[] default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := (select auth.uid());
  sole communities;
begin
  if me is null then raise exception 'Not signed in'; end if;
  for sole in
    select c.* from communities c
    join community_members m on m.community_id = c.id and m.user_id = me and m.role = 'admin'
    where not exists (select 1 from community_members o where o.community_id = c.id and o.role = 'admin' and o.user_id <> me)
  loop
    if not (sole.name = any (coalesce(confirm_names, array[]::text[]))) then
      raise exception 'Confirm deleting %, which has no other admin', sole.name;
    end if;
    delete from communities where id = sole.id;
  end loop;
  delete from auth.users where id = me;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'create_community(text, text)', 'join_community(text)', 'leave_community(uuid)',
    'set_member_role(uuid, text)', 'list_prayer_requests(uuid)', 'pray_for_request(uuid)',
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
alter publication supabase_realtime add table community_members, events, announcements;
