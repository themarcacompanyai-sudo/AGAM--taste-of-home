-- 005 · Supabase only. Run after 004.
-- Allow the optional 3D platter model (GLB) in the public media bucket. Uploads stay server-only.
update storage.buckets
  set allowed_mime_types = array['image/webp','model/gltf-binary'], file_size_limit = 4194304
  where id = 'agam';
-- Hosted staff profiles must correspond to Supabase Auth users.
do $$ begin
  if not exists(select 1 from pg_constraint where conname='profiles_user') then
    alter table profiles add constraint profiles_user foreign key(id) references auth.users(id) on delete cascade;
  end if;
end $$;
