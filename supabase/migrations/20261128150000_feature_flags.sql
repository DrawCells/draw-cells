-- ---------------------------------------------------------------------------
-- Feature flags. Each environment is its own Supabase project, so staging and
-- prod hold independent values; no redeploy needed. Everyone/Admins are set in
-- the table editor; individual users from the flags dialog on /admin.
--
-- A flag is on for a user when any of these holds:
--   feature_flags.enabled   on for everyone
--   feature_flags.admins    on for ADMIN_EMAILS (evaluated in lib/featureFlags.ts,
--                           since the admin list lives in the environment)
--   feature_flag_users      on for that individual user
--
-- A flag with no row is off. Both tables are server-only (service role).
-- ---------------------------------------------------------------------------
create table if not exists public.feature_flags (
  key          text        primary key,
  description  text        not null default '',
  enabled      boolean     not null default false,
  admins       boolean     not null default false,
  updated_at   timestamptz not null default now()
);

-- Per-user grants: one row per (flag, user). Deleting a user or a flag removes
-- their rows.
create table if not exists public.feature_flag_users (
  flag_key    text        not null references public.feature_flags (key)
                            on update cascade on delete cascade,
  user_id     uuid        not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  -- The admin who granted it.
  created_by  uuid        references auth.users (id) on delete set null,
  primary key (flag_key, user_id)
);

-- Flags are evaluated per request for the signed-in user.
create index if not exists feature_flag_users_user_id_idx
  on public.feature_flag_users (user_id);

-- RLS with no policies, and no grants beyond the service role (the admin page
-- and lib/featureFlags.ts). Don't rely on Supabase's default grants. The app
-- only ever creates a flag row (on its first grant); Everyone/Admins are
-- changed in the table editor, which runs as postgres.
alter table public.feature_flags enable row level security;
alter table public.feature_flag_users enable row level security;
revoke all on table public.feature_flags from public, anon, authenticated, service_role;
revoke all on table public.feature_flag_users from public, anon, authenticated, service_role;
grant select, insert on table public.feature_flags to service_role;
grant select, insert, delete on table public.feature_flag_users to service_role;

-- Keep updated_at honest however a flag is flipped.
create or replace function public.feature_flags_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists feature_flags_touch_updated_at on public.feature_flags;
create trigger feature_flags_touch_updated_at
  before update on public.feature_flags
  for each row execute function public.feature_flags_touch_updated_at();

-- The "Build with AI" chat in the editor. Admins only until it's released.
insert into public.feature_flags (key, description, enabled, admins)
values ('ai_agent', 'Build with AI chat in the editor (button, panel and /api/chat)', false, true)
on conflict (key) do nothing;
