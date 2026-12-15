insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('agam','agam',true,4194304,array['image/webp']) on conflict do nothing;
alter table admins add foreign key(id) references auth.users(id) on delete cascade;
