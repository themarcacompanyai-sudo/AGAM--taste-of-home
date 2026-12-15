-- Private application tables are served only through the validating Node routes.
-- Deny the browser roles even if the project grants broad default privileges.
revoke all on public.categories, public.foods, public.assignments, public.pricing,
 public.areas, public.events, public.collections, public.members, public.blocks,
 public.admins, public.requests, public.lines, public.revisions, public.audit, public.limits
 from anon, authenticated;
