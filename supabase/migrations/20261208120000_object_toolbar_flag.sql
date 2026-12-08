-- The floating toolbar over the selected objects in the editor. Admins only
-- until it's released.
insert into public.feature_flags (key, description, enabled, admins)
values ('object_toolbar', 'Floating toolbar over the selected objects in the editor', false, true)
on conflict (key) do nothing;
