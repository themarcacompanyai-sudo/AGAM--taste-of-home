-- Run once as the database owner after replacing the placeholder with the confirmed owner's email.
do $$
declare owner_id uuid;
begin
  select id into strict owner_id from auth.users where lower(email)=lower('REPLACE_WITH_ADMIN_BOOTSTRAP_EMAIL') and email_confirmed_at is not null;
  insert into public.admins(id) values(owner_id) on conflict do nothing;
end $$;
