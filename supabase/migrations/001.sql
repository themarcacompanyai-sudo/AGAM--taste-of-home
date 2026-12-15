create table categories(id uuid primary key default gen_random_uuid(),name text unique not null,slug text unique not null,data jsonb not null);
create table foods(id uuid primary key default gen_random_uuid(),name text unique not null,slug text unique not null,data jsonb not null);
create table assignments(food uuid references foods on delete cascade,category uuid references categories on delete cascade,primary key(food,category));
create index on assignments(category);
create table pricing(food uuid primary key references foods on delete cascade,data jsonb not null);
create table areas(id uuid primary key default gen_random_uuid(),pin text unique not null,data jsonb not null);
create table events(id uuid primary key default gen_random_uuid(),data jsonb not null);
create table collections(id uuid primary key default gen_random_uuid(),data jsonb not null);
create table members(collection uuid references collections on delete cascade,food uuid references foods on delete cascade,primary key(collection,food));
create table blocks(id text primary key,data jsonb not null);
create table admins(id uuid primary key);
create table requests(id uuid primary key,created timestamptz default now(),kind text not null,status text not null,customer jsonb not null,summary jsonb not null,payment_status text default 'Pending',payment_provider text,transaction_reference text,paid_amount bigint default 0,currency text default 'INR',paid_at timestamptz);
create index on requests(kind,created desc);
create index on requests(status);
create table lines(request uuid references requests,food uuid references foods,snapshot jsonb not null,primary key(request,food));
create table revisions(id uuid primary key default gen_random_uuid(),created timestamptz default now(),request uuid references requests,data jsonb not null);
create index on revisions(request,created);
create table audit(id uuid primary key default gen_random_uuid(),created timestamptz default now(),actor text,action text,request uuid references requests,note text);
create index on audit(request,created);
create table limits(key text primary key,hits int,expires timestamptz);
do $$ declare t text; begin
foreach t in array array['categories','foods','assignments','pricing','areas','events','collections','members','blocks','admins','requests','lines','revisions','audit','limits'] loop
execute format('alter table %I enable row level security',t);
if t in ('categories','foods','areas','events','collections','blocks','pricing') then
execute format('alter table %I add column updated timestamptz default now()',t);
end if;
end loop; end $$;
