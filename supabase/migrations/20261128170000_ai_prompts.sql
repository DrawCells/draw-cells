-- ---------------------------------------------------------------------------
-- AI chat prompts, editable by admins from /admin/ai.
--
-- Append-only: every save inserts a new version, and the current prompt for a
-- key is its latest row. That gives a history to restore from for free, and an
-- edit can never be lost to a concurrent save.
--
-- The app keeps a built-in default for every key (src/Ai/prompts.ts) and uses
-- it while a key has no rows, so this table starts empty. The keys are checked
-- in the app, not here, so adding a prompt doesn't need a migration.
--
-- Server-only: the chat route reads it and the admin page writes it, both with
-- the service role.
-- ---------------------------------------------------------------------------
create table if not exists public.ai_prompts (
  id          bigint generated always as identity primary key,
  key         text        not null,
  content     text        not null check (length(content) <= 100000),
  created_at  timestamptz not null default now(),
  created_by  uuid        references auth.users (id) on delete set null
);

create index if not exists ai_prompts_key_id_idx
  on public.ai_prompts (key, id desc);

alter table public.ai_prompts enable row level security;

-- Supabase's default privileges grant every role full access to new tables.
-- Only the service role needs this one, and it only ever reads and appends.
revoke all on table public.ai_prompts from public, anon, authenticated, service_role;
grant select, insert on table public.ai_prompts to service_role;

-- The current version of each prompt.
create or replace view public.ai_prompts_current
with (security_invoker = true) as
  select distinct on (key) id, key, content, created_at, created_by
  from public.ai_prompts
  order by key, id desc;

revoke all on table public.ai_prompts_current from public, anon, authenticated, service_role;
grant select on table public.ai_prompts_current to service_role;
