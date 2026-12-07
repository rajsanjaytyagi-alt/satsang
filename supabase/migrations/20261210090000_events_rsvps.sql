-- Phase 1: events for chosen groups, repeating events, capacity and RSVPs.
--
--   * An event is for everyone or for chosen groups, like notices. Leaders
--     (admins and teachers) see every event in their org.
--   * Events are created through create_event(), so an event, its groups and
--     its repeats are saved together. A repeating event is stored as one row
--     per date sharing a series_id, so people RSVP to each date separately.
--   * RSVPs: going / maybe / can't go, with how many adults and children.
--     Members see totals and their own answer; leaders also see who's coming
--     (event_rsvp_list). Capacity is checked when someone says they're going.

alter table events
  add column audience text not null default 'everyone' check (audience in ('everyone', 'segments')),
  add column series_id uuid,
  add column repeat text not null default 'none' check (repeat in ('none', 'weekly', 'fortnightly', 'monthly')),
  add column capacity integer check (capacity is null or capacity between 1 and 10000),
  add column rsvp_enabled boolean not null default true;
create index events_series_idx on events (series_id) where series_id is not null;

create table event_segments (
  event_id uuid not null references events on delete cascade,
  segment_id uuid not null references segments on delete cascade,
  primary key (event_id, segment_id)
);
create index event_segments_segment_idx on event_segments (segment_id);

create table event_rsvps (
  event_id uuid not null references events on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  status text not null check (status in ('going', 'maybe', 'no')),
  adults integer not null default 1 check (adults between 0 and 20),
  children integer not null default 0 check (children between 0 and 20),
  updated_at timestamptz not null default now(),
  primary key (event_id, user_id),
  check (status <> 'going' or adults + children >= 1)
);
create index event_rsvps_user_idx on event_rsvps (user_id);

----------------------------------------------------------------------------
-- Helpers
----------------------------------------------------------------------------

create function private.in_event_audience(target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from event_segments s
    join segment_members sm on sm.segment_id = s.segment_id
    join memberships m on m.id = sm.membership_id
    where s.event_id = target and m.user_id = (select auth.uid())
  );
$$;

-- Whether the caller may see this event (member, and it's meant for them).
create function private.can_see_event(target uuid) returns boolean
language sql stable security definer set search_path = public, private as $$
  select exists (
    select 1 from events e
    where e.id = target
      and (
        private.has_role(e.org_id, array['admin', 'teacher'])
        or (private.is_member_of(e.org_id) and (e.audience = 'everyone' or private.in_event_audience(e.id)))
      )
  );
$$;

revoke execute on function private.in_event_audience(uuid) from public, anon;
revoke execute on function private.can_see_event(uuid) from public, anon;
grant execute on function private.in_event_audience(uuid) to authenticated;
grant execute on function private.can_see_event(uuid) to authenticated;

----------------------------------------------------------------------------
-- Row-Level Security
----------------------------------------------------------------------------

drop trigger events_prepare on events;
drop function private.prepare_event();

drop policy "members read events" on events;
drop policy "leaders add events" on events;
create policy "read events meant for you" on events for select to authenticated using (
  private.has_role(org_id, array['admin', 'teacher'])
  or (private.is_member_of(org_id) and (audience = 'everyone' or private.in_event_audience(id)))
);
revoke insert on events from authenticated;
revoke update on events from authenticated;
grant update (title, details, location, starts_at, ends_at, capacity, rsvp_enabled) on events to authenticated;

alter table event_segments enable row level security;
alter table event_rsvps enable row level security;

create policy "read audience of visible events" on event_segments for select to authenticated
  using (exists (select 1 from events e where e.id = event_id));
revoke insert, update, delete on event_segments from authenticated;

-- Your own RSVPs; changes go through set_rsvp() (capacity check). Others'
-- answers reach leaders through event_rsvp_list().
create policy "read own rsvps" on event_rsvps for select to authenticated using (user_id = (select auth.uid()));
create policy "withdraw own rsvp" on event_rsvps for delete to authenticated using (user_id = (select auth.uid()));
revoke insert, update on event_rsvps from authenticated;

----------------------------------------------------------------------------
-- RPCs
----------------------------------------------------------------------------

-- Creates an event (and its repeats), for everyone or the given groups.
-- Repeats: up to 26 dates for weekly/fortnightly, 12 for monthly.
create function create_event(
  target_org_id uuid,
  event_title text,
  event_starts_at timestamptz,
  event_ends_at timestamptz default null,
  event_location text default null,
  event_details text default null,
  segment_ids uuid[] default null,
  repeat_rule text default 'none',
  occurrences integer default 1,
  event_capacity integer default null,
  allow_rsvp boolean default true
) returns setof events
language plpgsql security definer set search_path = public, private as $$
declare
  me uuid := (select auth.uid());
  targeted boolean := coalesce(cardinality(segment_ids), 0) > 0;
  series uuid := case when repeat_rule = 'none' then null else gen_random_uuid() end;
  step interval := case repeat_rule when 'weekly' then interval '7 days' when 'fortnightly' then interval '14 days' when 'monthly' then interval '1 month' end;
  total integer := case when repeat_rule = 'none' then 1 else coalesce(occurrences, 1) end;
  max_total integer := case when repeat_rule = 'monthly' then 12 else 26 end;
  i integer;
  created events;
begin
  if not private.has_role(target_org_id, array['admin', 'teacher']) then raise exception 'Only admins and teachers can add events'; end if;
  if repeat_rule not in ('none', 'weekly', 'fortnightly', 'monthly') then raise exception 'Unknown repeat'; end if;
  if total < 1 or total > max_total then raise exception 'Too many repeats'; end if;
  if event_starts_at < now() - interval '1 day' then raise exception 'Events can’t start in the past'; end if;
  if targeted and exists (
    select 1 from unnest(segment_ids) as sid
    where not exists (select 1 from segments s where s.id = sid and s.org_id = target_org_id)
  ) then
    raise exception 'Unknown group';
  end if;

  for i in 0 .. total - 1 loop
    insert into events (org_id, title, details, location, starts_at, ends_at, created_by, audience, series_id, repeat, capacity, rsvp_enabled)
    values (
      target_org_id, btrim(event_title), nullif(btrim(event_details), ''), nullif(btrim(event_location), ''),
      -- Monthly steps count from the first date, so the 31st stays the 31st where it can.
      event_starts_at + coalesce(step * i, interval '0'),
      event_ends_at + coalesce(step * i, interval '0'),
      me, case when targeted then 'segments' else 'everyone' end, series, repeat_rule,
      event_capacity, coalesce(allow_rsvp, true)
    )
    returning * into created;
    if targeted then
      insert into event_segments (event_id, segment_id)
      select created.id, sid from (select distinct unnest(segment_ids) as sid) u;
    end if;
    return next created;
  end loop;
end;
$$;

-- Removes one date, or that date and every later one in its series.
create function delete_event(target_event_id uuid, and_following boolean default false) returns integer
language plpgsql security definer set search_path = public, private as $$
declare
  target events;
  removed integer;
begin
  select * into target from events where id = target_event_id;
  if target.id is null or not private.has_role(target.org_id, array['admin', 'teacher']) then
    raise exception 'Only admins and teachers can remove events';
  end if;
  if and_following and target.series_id is not null then
    delete from events where series_id = target.series_id and starts_at >= target.starts_at;
  else
    delete from events where id = target.id;
  end if;
  get diagnostics removed = row_count;
  return removed;
end;
$$;

-- Answers an event. Saying "going" checks the event has room.
create function set_rsvp(target_event_id uuid, rsvp_status text, adult_count integer default 1, child_count integer default 0)
returns event_rsvps
language plpgsql security definer set search_path = public, private as $$
declare
  me uuid := (select auth.uid());
  target events;
  taken integer;
  saved event_rsvps;
begin
  if rsvp_status not in ('going', 'maybe', 'no') then raise exception 'Unknown answer'; end if;
  select * into target from events where id = target_event_id for update;
  if target.id is null or not private.can_see_event(target.id) then raise exception 'Event not found'; end if;
  if not target.rsvp_enabled then raise exception 'This event doesn’t take RSVPs'; end if;
  if coalesce(target.ends_at, target.starts_at) < now() then raise exception 'This event has finished'; end if;
  if rsvp_status = 'going' and target.capacity is not null then
    select coalesce(sum(adults + children), 0) into taken
    from event_rsvps where event_id = target.id and status = 'going' and user_id <> me;
    if taken + coalesce(adult_count, 1) + coalesce(child_count, 0) > target.capacity then
      raise exception 'Sorry, this event is full';
    end if;
  end if;
  insert into event_rsvps (event_id, user_id, status, adults, children, updated_at)
  values (target.id, me, rsvp_status,
          case when rsvp_status = 'no' then 0 else coalesce(adult_count, 1) end,
          case when rsvp_status = 'no' then 0 else coalesce(child_count, 0) end,
          now())
  on conflict (event_id, user_id) do update
    set status = excluded.status, adults = excluded.adults, children = excluded.children, updated_at = now()
  returning * into saved;
  return saved;
end;
$$;

-- Totals for the events the caller can see: people going (adults +
-- children), households going, maybe, and the caller's own answer.
create function event_rsvp_summaries(target_org_id uuid, from_time timestamptz)
returns table (
  event_id uuid, going_people integer, going_households integer, maybe_households integer,
  my_status text, my_adults integer, my_children integer
)
language sql stable security definer set search_path = public, private as $$
  select e.id,
         coalesce(sum(r.adults + r.children) filter (where r.status = 'going'), 0)::integer,
         (count(r.user_id) filter (where r.status = 'going'))::integer,
         (count(r.user_id) filter (where r.status = 'maybe'))::integer,
         max(r.status) filter (where r.user_id = (select auth.uid())),
         max(r.adults) filter (where r.user_id = (select auth.uid())),
         max(r.children) filter (where r.user_id = (select auth.uid()))
  from events e
  left join event_rsvps r on r.event_id = e.id
  where e.org_id = target_org_id
    and coalesce(e.ends_at, e.starts_at) >= from_time
    and private.can_see_event(e.id)
  group by e.id;
$$;

-- For leaders: who has answered, with their name in the org.
create function event_rsvp_list(target_event_id uuid)
returns table (display_name text, status text, adults integer, children integer, updated_at timestamptz)
language sql stable security definer set search_path = public, private as $$
  select m.display_name, r.status, r.adults, r.children, r.updated_at
  from event_rsvps r
  join events e on e.id = r.event_id
  join memberships m on m.org_id = e.org_id and m.user_id = r.user_id
  where r.event_id = target_event_id and private.has_role(e.org_id, array['admin', 'teacher'])
  order by r.status, m.display_name;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'create_event(uuid, text, timestamptz, timestamptz, text, text, uuid[], text, integer, integer, boolean)',
    'delete_event(uuid, boolean)',
    'set_rsvp(uuid, text, integer, integer)',
    'event_rsvp_summaries(uuid, timestamptz)',
    'event_rsvp_list(uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
