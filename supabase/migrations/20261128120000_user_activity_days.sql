-- ---------------------------------------------------------------------------
-- Daily user activity: one row per user per active day (UTC).
--
-- Feeds the admin users list (last active, time spent) and DAU/WAU/MAU.
-- auth.users.last_sign_in_at can't: it only moves on a real sign-in, never on a
-- token refresh, and proxy.ts refreshes sessions on every request. The auth
-- audit log isn't written to the database on these projects (disabled to save
-- space), so the app records activity itself.
--
-- Writes: signed-in pages ping /api/activity while the tab is visible and the
-- user is interacting (see src/Activity/useActivityHeartbeat.ts), which calls
-- record_activity(). Reads: the admin page, via the service role.
-- ---------------------------------------------------------------------------
create table if not exists public.user_activity_days (
  user_id          uuid        not null references auth.users (id) on delete cascade,
  day              date        not null,
  first_active_at  timestamptz not null,
  last_active_at   timestamptz not null,
  -- Approximate time in the app: the sum of gaps between consecutive pings,
  -- counting only gaps short enough to be the same sitting (see below).
  active_seconds   integer     not null default 0,
  primary key (user_id, day)
);

create index if not exists user_activity_days_day_idx
  on public.user_activity_days (day);

-- RLS on with no policies: users can't read or write rows directly. Writes go
-- through record_activity(); the admin page reads with the service role.
alter table public.user_activity_days enable row level security;

-- Don't rely on Supabase's default grants (which give anon/authenticated full
-- table privileges, leaving RLS as the only guard). The service role only
-- needs to read.
revoke all on table public.user_activity_days from public, anon, authenticated;
grant select on table public.user_activity_days to service_role;

-- ---------------------------------------------------------------------------
-- Records a ping for the calling user. The user comes from the JWT and the time
-- from the database clock, so a client can't write for someone else or pick
-- its own timestamps.
--
-- Pings arrive about every 5 minutes while someone is using the app. A gap of
-- up to 10 minutes counts as continuous use (one missed ping is tolerated); a
-- longer gap starts a new sitting and adds nothing. Pings within 30 seconds of
-- the last recorded one are dropped: the next accepted ping still counts the
-- whole gap, so no time is lost.
-- ---------------------------------------------------------------------------
create or replace function public.record_activity()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  ts  timestamptz := now();
begin
  if uid is null then
    return;
  end if;

  insert into public.user_activity_days as a
    (user_id, day, first_active_at, last_active_at)
  values
    (uid, (ts at time zone 'utc')::date, ts, ts)
  on conflict (user_id, day) do update
    set last_active_at = excluded.last_active_at,
        active_seconds = a.active_seconds + case
          when excluded.last_active_at - a.last_active_at <= interval '10 minutes'
            then extract(epoch from excluded.last_active_at - a.last_active_at)::integer
          else 0
        end
    where a.last_active_at < excluded.last_active_at - interval '30 seconds';
end;
$$;

revoke all on function public.record_activity() from public, anon;
grant execute on function public.record_activity() to authenticated;

-- ---------------------------------------------------------------------------
-- Admin: per-user activity summary for the users list.
-- ---------------------------------------------------------------------------
create or replace function public.admin_users_activity()
returns table (
  user_id            uuid,
  last_active_at     timestamptz,
  active_days_30d    bigint,
  active_seconds_30d bigint
)
language sql
stable
set search_path = ''
as $$
  select
    a.user_id,
    max(a.last_active_at),
    count(*) filter (where a.day > (now() at time zone 'utc')::date - 30),
    coalesce(sum(a.active_seconds)
      filter (where a.day > (now() at time zone 'utc')::date - 30), 0)
  from public.user_activity_days a
  group by a.user_id;
$$;

-- ---------------------------------------------------------------------------
-- Admin: DAU / WAU / MAU for each of the last p_days days (UTC), oldest first.
-- WAU and MAU are rolling: distinct users over the 7 / 30 days ending that day.
-- ---------------------------------------------------------------------------
create or replace function public.admin_activity_stats(p_days integer default 30)
returns table (day date, dau bigint, wau bigint, mau bigint)
language sql
stable
set search_path = ''
as $$
  with days as (
    select generate_series(
      (now() at time zone 'utc')::date - (p_days - 1),
      (now() at time zone 'utc')::date,
      interval '1 day'
    )::date as d
  )
  select
    days.d,
    (select count(*) from public.user_activity_days a
      where a.day = days.d),
    (select count(distinct a.user_id) from public.user_activity_days a
      where a.day between days.d - 6 and days.d),
    (select count(distinct a.user_id) from public.user_activity_days a
      where a.day between days.d - 29 and days.d)
  from days
  order by days.d;
$$;

-- Both admin functions are security invoker: the service role bypasses RLS and
-- sees every row. Nobody else may call them.
revoke all on function public.admin_users_activity() from public, anon, authenticated;
revoke all on function public.admin_activity_stats(integer) from public, anon, authenticated;
grant execute on function public.admin_users_activity() to service_role;
grant execute on function public.admin_activity_stats(integer) to service_role;

-- ---------------------------------------------------------------------------
-- One-time seed so "last active" isn't empty on day one: each user's latest
-- session activity and last sign-in, as single moments (active_seconds = 0).
-- Days before this migration only hold these points, so DAU history before
-- the deploy date undercounts.
-- ---------------------------------------------------------------------------
insert into public.user_activity_days (user_id, day, first_active_at, last_active_at)
select
  t.user_id,
  (t.ts at time zone 'utc')::date,
  min(t.ts),
  max(t.ts)
from (
  select
    s.user_id,
    -- refreshed_at is a UTC timestamp stored without a time zone.
    greatest(s.refreshed_at at time zone 'utc', s.updated_at, s.created_at) as ts
  from auth.sessions s
  union all
  select u.id, u.last_sign_in_at
  from auth.users u
  where u.last_sign_in_at is not null
) t
where t.ts is not null
group by t.user_id, (t.ts at time zone 'utc')::date
on conflict (user_id, day) do nothing;
