-- ---------------------------------------------------------------------------
-- When the user first put something on a slide: an object or a background,
-- in any presentation. Until then the editor shows its first-run teaching on
-- an empty first frame; after, never again. Set by the save route.
--
-- Everyone who already has such a presentation has started.
-- ---------------------------------------------------------------------------
alter table profiles add column if not exists started_at timestamptz;

update profiles
set started_at = now()
where started_at is null
  and exists (
    select 1
    from presentations p,
      jsonb_array_elements(
        case when jsonb_typeof(p.frames) = 'array' then p.frames else '[]'::jsonb end
      ) f
    where p.user_id = profiles.id
      and (
        jsonb_typeof(f -> 'sprites') = 'array' and jsonb_array_length(f -> 'sprites') > 0
        or coalesce(f ->> 'backgroundUrl', '') <> ''
        or upper(coalesce(f ->> 'backgroundColor', '#FFFFFF')) <> '#FFFFFF'
      )
  );
