-- Phase 1: notices for chosen groups, scheduled and repeating notices, and
-- read counts.
--
--   * A notice is for everyone, or for one or more groups (segments). Members
--     see a notice only once it's sent, and only if it's for them. Admins see
--     everything in their org, including what's scheduled.
--   * Notices are posted through post_announcement(), so a notice and its
--     groups are saved together: a "Youth only" notice is never briefly
--     visible to everyone.
--   * Scheduled notices go out when private.publish_due_announcements() runs
--     (every minute via pg_cron on Supabase). A repeating notice schedules its
--     next copy when it goes out; deleting the upcoming copy stops the series.
--   * Reads: members record which notices they've opened; admins see "read by
--     X of Y" through announcement_read_stats().

alter table announcements
  add column audience text not null default 'everyone' check (audience in ('everyone', 'segments')),
  add column status text not null default 'sent' check (status in ('scheduled', 'sent')),
  add column send_at timestamptz,
  add column published_at timestamptz,
  add column repeat text not null default 'none' check (repeat in ('none', 'weekly', 'monthly')),
  add column push boolean not null default true;
update announcements set send_at = created_at, published_at = created_at;
alter table announcements alter column send_at set not null;
alter table announcements add check ((status = 'sent') = (published_at is not null));
create index announcements_due_idx on announcements (send_at) where status = 'scheduled';
drop index announcements_org_idx;
create index announcements_org_idx on announcements (org_id, published_at desc);

create table announcement_segments (
  announcement_id uuid not null references announcements on delete cascade,
  segment_id uuid not null references segments on delete cascade,
  primary key (announcement_id, segment_id)
);
create index announcement_segments_segment_idx on announcement_segments (segment_id);

create table announcement_reads (
  announcement_id uuid not null references announcements on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  read_at timestamptz not null default now(),
  primary key (announcement_id, user_id)
);
create index announcement_reads_user_idx on announcement_reads (user_id);

----------------------------------------------------------------------------
-- Helpers
----------------------------------------------------------------------------

-- Whether the caller is in one of the groups a notice is for.
create function private.in_announcement_audience(target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from announcement_segments s
    join segment_members sm on sm.segment_id = s.segment_id
    join memberships m on m.id = sm.membership_id
    where s.announcement_id = target and m.user_id = (select auth.uid())
  );
$$;

-- The next send time for a repeating notice.
create function private.next_send_at(from_time timestamptz, rule text) returns timestamptz
language sql immutable as $$
  select case rule
    when 'weekly' then from_time + interval '7 days'
    when 'monthly' then from_time + interval '1 month'
  end;
$$;

-- Queues the next copy of a repeating notice that has just gone out.
create function private.schedule_next(sent_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  src announcements;
  next_id uuid;
begin
  select * into src from announcements where id = sent_id;
  if src.id is null or src.repeat = 'none' then return; end if;
  insert into announcements (org_id, title, body, pinned, author_name, created_by, audience, status, send_at, published_at, repeat, push)
  values (src.org_id, src.title, src.body, src.pinned, src.author_name, src.created_by, src.audience, 'scheduled',
          private.next_send_at(src.send_at, src.repeat), null, src.repeat, src.push)
  returning id into next_id;
  insert into announcement_segments (announcement_id, segment_id)
  select next_id, segment_id from announcement_segments where announcement_id = src.id;
end;
$$;

revoke execute on function private.in_announcement_audience(uuid) from public, anon;
grant execute on function private.in_announcement_audience(uuid) to authenticated;
revoke execute on function private.schedule_next(uuid) from public, anon, authenticated;
revoke execute on function private.next_send_at(timestamptz, text) from public, anon, authenticated;

----------------------------------------------------------------------------
-- Row-Level Security
----------------------------------------------------------------------------

-- The old trigger only set the author; posting now goes through the RPC.
drop trigger announcements_prepare on announcements;
drop function private.prepare_announcement();

drop policy "members read announcements" on announcements;
drop policy "admins post announcements" on announcements;
create policy "read announcements meant for you" on announcements for select to authenticated using (
  private.has_role(org_id, array['admin'])
  or (
    private.is_member_of(org_id)
    and status = 'sent'
    and (audience = 'everyone' or private.in_announcement_audience(id))
  )
);
revoke insert on announcements from authenticated;
-- Admins can fix a typo, pin or unpin; who it's for and when are set when posting.
revoke update on announcements from authenticated;
grant update (title, body, pinned) on announcements to authenticated;

alter table announcement_segments enable row level security;
alter table announcement_reads enable row level security;

-- Which groups a notice is for: visible alongside the notice itself.
create policy "read audience of visible notices" on announcement_segments for select to authenticated
  using (exists (select 1 from announcements a where a.id = announcement_id));
revoke insert, update, delete on announcement_segments from authenticated;

create policy "read own reads" on announcement_reads for select to authenticated using (user_id = (select auth.uid()));
create policy "record own reads" on announcement_reads for insert to authenticated with check (
  user_id = (select auth.uid())
  and exists (select 1 from announcements a where a.id = announcement_id and a.status = 'sent')
);
revoke update, delete on announcement_reads from authenticated;

----------------------------------------------------------------------------
-- RPCs
----------------------------------------------------------------------------

-- Posts a notice: now (send_at null or past) or later, for everyone or for
-- the given groups, optionally repeating.
create function post_announcement(
  target_org_id uuid,
  notice_title text,
  notice_body text,
  segment_ids uuid[] default null,
  send_time timestamptz default null,
  repeat_rule text default 'none',
  is_pinned boolean default false,
  send_push boolean default true
) returns announcements
language plpgsql security definer set search_path = public, private as $$
declare
  now_ts timestamptz := now();
  goes_now boolean := send_time is null or send_time <= now_ts + interval '1 minute';
  targeted boolean := coalesce(cardinality(segment_ids), 0) > 0;
  created announcements;
begin
  if not private.has_role(target_org_id, array['admin']) then raise exception 'Only an admin can post notices'; end if;
  if repeat_rule not in ('none', 'weekly', 'monthly') then raise exception 'Unknown repeat'; end if;
  if send_time is not null and send_time > now_ts + interval '1 year' then raise exception 'Notices can be scheduled up to a year ahead'; end if;
  if targeted and exists (
    select 1 from unnest(segment_ids) as sid
    where not exists (select 1 from segments s where s.id = sid and s.org_id = target_org_id)
  ) then
    raise exception 'Unknown group';
  end if;

  insert into announcements (org_id, title, body, pinned, author_name, created_by, audience, status, send_at, published_at, repeat, push)
  values (
    target_org_id, btrim(notice_title), btrim(notice_body), coalesce(is_pinned, false),
    private.my_name_in(target_org_id), (select auth.uid()),
    case when targeted then 'segments' else 'everyone' end,
    case when goes_now then 'sent' else 'scheduled' end,
    case when goes_now then now_ts else send_time end,
    case when goes_now then now_ts end,
    repeat_rule, coalesce(send_push, true)
  )
  returning * into created;

  if targeted then
    insert into announcement_segments (announcement_id, segment_id)
    select created.id, sid from (select distinct unnest(segment_ids) as sid) u;
  end if;
  if goes_now then perform private.schedule_next(created.id); end if;
  return created;
end;
$$;

-- For admins: how many people a notice is for, and how many have opened it.
create function announcement_read_stats(target_org_id uuid)
returns table (announcement_id uuid, audience_count integer, read_count integer)
language sql stable security definer set search_path = public, private as $$
  select a.id,
         case when a.audience = 'everyone'
           then (select count(*) from memberships m where m.org_id = a.org_id)
           else (
             select count(distinct sm.membership_id)
             from announcement_segments s join segment_members sm on sm.segment_id = s.segment_id
             where s.announcement_id = a.id
           )
         end::integer,
         (select count(*) from announcement_reads r where r.announcement_id = a.id)::integer
  from announcements a
  where a.org_id = target_org_id and a.status = 'sent' and private.has_role(target_org_id, array['admin']);
$$;

-- Sends every scheduled notice that's due. Run by pg_cron, never by the app.
create function private.publish_due_announcements() returns integer
language plpgsql security definer set search_path = public, private as $$
declare
  due record;
  sent integer := 0;
begin
  for due in
    select id from announcements where status = 'scheduled' and send_at <= now() order by send_at for update skip locked
  loop
    update announcements set status = 'sent', published_at = now() where id = due.id;
    perform private.schedule_next(due.id);
    sent := sent + 1;
  end loop;
  return sent;
end;
$$;
revoke execute on function private.publish_due_announcements() from public, anon, authenticated;

do $$
declare f text;
begin
  foreach f in array array[
    'post_announcement(uuid, text, text, uuid[], timestamptz, text, boolean, boolean)',
    'announcement_read_stats(uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- Schedule the publisher every minute where pg_cron exists (Supabase); local
-- test databases skip this.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('publish-due-announcements', '* * * * *', 'select private.publish_due_announcements()');
  end if;
end $$;
