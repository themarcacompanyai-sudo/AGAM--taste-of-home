-- Run once as the database owner after replacing the placeholder with the confirmed owner's email.
-- Grants the Owner role. The owner then adds other staff from /admin/staff.
do $$
declare owner_id uuid; owner_email text;
begin
  select id, email into strict owner_id, owner_email from auth.users
    where lower(email)=lower('REPLACE_WITH_ADMIN_BOOTSTRAP_EMAIL') and email_confirmed_at is not null;
  insert into public.admins(id) values(owner_id) on conflict do nothing;
  insert into public.profiles(id,email,role) values(owner_id, owner_email, 'owner')
    on conflict(id) do update set role='owner', active=true;
end $$;
