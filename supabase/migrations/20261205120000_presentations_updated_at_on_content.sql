-- ---------------------------------------------------------------------------
-- presentations.updated_at means "last edited" (the home page shows it), so
-- bump it only when what the user made changes: frames, title, canvas size.
--
-- The baseline trigger bumped it on every update. The editor autosaves right
-- after a presentation opens and again when thumbnails are rebuilt, previews
-- are written separately (preview_key), and maintenance scripts touch rows,
-- so opening a presentation counted as editing it. jsonb compares by value,
-- so re-saving identical frames doesn't count either.
--
-- scripts/slimPresentations.ts guards its writes on updated_at; a concurrent
-- edit still changes frames, so it still bumps updated_at and the guard holds.
-- ---------------------------------------------------------------------------
drop trigger if exists presentations_set_updated_at on presentations;

create trigger presentations_set_updated_at
  before update on presentations
  for each row
  when (
    old.frames is distinct from new.frames
    or old.title is distinct from new.title
    or old.canvas_width is distinct from new.canvas_width
    or old.canvas_height is distinct from new.canvas_height
  )
  execute function set_updated_at();
