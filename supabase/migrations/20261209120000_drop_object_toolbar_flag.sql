-- The floating object toolbar is released to everyone; the app no longer reads
-- its flag. Per-user grants go with it (on delete cascade).
delete from public.feature_flags where key = 'object_toolbar';
