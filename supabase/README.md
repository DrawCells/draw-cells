# Database schema

The schema lives in `migrations/`, one timestamped SQL file per change, applied
in order. `supabase db push` applies the ones a database has not seen yet and
records them in `supabase_migrations.schema_migrations`, so each project's
state can be checked with `supabase migration list`.

There are two remote projects. Every change goes to staging first.

| Project | Ref |
|---|---|
| Staging | `dsthhntmwkholnrvgtkg` |
| Prod (ScillustrateProd) | `kbzwuvacxxzurelagkzf` |

The commands below are for Supabase CLI v3. Database commands (`db push`,
`migration list`, `migration repair`) target the **local** stack unless given
`--remote`. Always name the project, as in `--remote=<ref>`: a bare `--remote`
uses whichever project was linked last, which may be prod. Each remote command
asks for that project's database password; pass `-p` to skip the prompt.

## Making a change

```sh
supabase migration new add_something     # creates migrations/<timestamp>_add_something.sql
# write the SQL — alter/create, never edit a migration that has been pushed

# staging first
supabase db push --remote=dsthhntmwkholnrvgtkg --dry-run   # shows what would be applied
supabase db push --remote=dsthhntmwkholnrvgtkg

# then prod
supabase db push --remote=kbzwuvacxxzurelagkzf --dry-run
supabase db push --remote=kbzwuvacxxzurelagkzf
```

Push from a checkout that has **every** migration the target database has
already applied, which is usually `staging`. `db push` refuses to run if the
database's history contains a migration missing from `migrations/`. If the dry
run lists anything you didn't expect, stop and find out why before pushing.

Apply a migration before deploying code that depends on it.

Write migrations that run once, in order, against the previous state: an
`alter table` for a change, not an edited `create table`. A migration that has
reached any remote database is history — fix mistakes with a new one.

## One-time setup (moving off schema.sql)

Until October 2026 the schema was a single `schema.sql`, applied by hand.
`20261009120000_baseline.sql` is that file unchanged. Staging and prod already
have it, so it must be **recorded as applied, not run** — running it again fails
on the first `create trigger` / `create policy`.

For each project:

```sh
supabase migration list --remote=<project-ref>                  # baseline shows as local-only
supabase migration repair 20261009120000 --status applied --remote=<project-ref>
supabase db push --remote=<project-ref> --dry-run               # should list only the later migrations
supabase db push --remote=<project-ref>
```

Before the `repair`, check the project actually matches the baseline — the
manual process left no record of what was applied where. The tables, policies,
`search_sprites`, and the `on_auth_user_created` trigger should all exist.
