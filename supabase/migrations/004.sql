-- 004 · Staff roles, readable order references, takeaway-only statuses.
-- Portable: runs on Supabase Postgres and on the local embedded database.
-- Non-destructive: delivery areas, delivery prices and historical delivery orders are kept.
create table if not exists roles(
  id text primary key,
  name text not null,
  permissions text[] not null
);
insert into roles(id,name,permissions) values
  ('owner','Owner','{*}'),
  ('admin','Admin','{overview,reports,menu,pricing,orders,catering,content,seo,settings,audit}'),
  ('menu_manager','Menu manager','{overview,menu,pricing}'),
  ('order_manager','Order manager','{overview,orders}'),
  ('catering_manager','Catering manager','{overview,catering}'),
  ('content_manager','Content manager','{overview,content,seo}')
on conflict(id) do update set name=excluded.name, permissions=excluded.permissions;

-- Hosted profiles use the Supabase Auth user id. Local development profiles may hold a scrypt hash.
create table if not exists profiles(
  id uuid primary key default gen_random_uuid(),
  email text not null,
  name text,
  role text not null references roles,
  active boolean not null default true,
  password_hash text,
  created timestamptz default now(),
  updated timestamptz default now()
);
create unique index if not exists profiles_email on profiles(lower(email));

alter table requests add column if not exists reference text;
update requests set reference = 'AGM-' || upper(left(kind,1)) || '-'
  || to_char(created at time zone 'Asia/Kolkata','YYMMDD') || '-'
  || upper(substr(replace(id::text,'-',''),1,6))
  where reference is null;
create unique index if not exists requests_reference on requests(reference);

update requests set status='Pending Confirmation' where status='Pending confirmation';
update requests set status='Ready for Pickup' where status='Ready for pickup';

alter table audit add column if not exists entity text;
create index if not exists audit_created on audit(created desc);

alter table roles enable row level security;
alter table profiles enable row level security;

do $$ begin
  -- Supabase only: carry existing administrators over as owners and deny browser roles.
  if to_regclass('auth.users') is not null then
    execute $q$insert into profiles(id,email,role)
      select a.id, u.email, 'owner' from admins a join auth.users u on u.id=a.id
      on conflict do nothing$q$;
  end if;
  if exists(select 1 from pg_roles where rolname='anon') then
    execute 'revoke all on public.roles, public.profiles from anon, authenticated';
  end if;
end $$;

-- FAQ slot 2 used to describe delivery; it now explains payment. Drop a stale custom answer.
update blocks set data = data - 'answer2' where id='faq' and data->>'answer2' ilike '%deliver%';
