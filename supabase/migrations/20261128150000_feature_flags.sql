-- ---------------------------------------------------------------------------
-- Feature flags, one row per flag. Each environment is its own Supabase
-- project, so staging and prod hold independent values: flip a flag in that
-- project's table editor, no redeploy needed.
--
-- A flag is on for a user when any of these holds:
--   enabled         on for everyone
--   admins          on for ADMIN_EMAILS (evaluated in lib/featureFlags.ts, since
--                   the admin list lives in the environment, not the database)
--   allowed_emails  on for these users (beta testers)
--
-- A flag with no row is off. Read server-side only, via the service role.
-- ---------------------------------------------------------------------------
create table if not exists public.feature_flags (
  key             text        primary key,
  description     text        not null default '',
  enabled         boolean     not null default false,
  admins          boolean     not null default false,
  allowed_emails  text[]      not null default '{}',
  updated_at      timestamptz not null default now()
);

alter table public.feature_flags enable row level security;

-- RLS with no policies, plus no grants: only the service role reads it.
revoke all on table public.feature_flags from public, anon, authenticated;
grant select on table public.feature_flags to service_role;

-- Keep updated_at honest when a flag is flipped in the table editor.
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
