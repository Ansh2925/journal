-- Explicit Data API table & sequence privileges for authenticated and service_role
-- Required because public schema default privileges revoke automatic table grants on new projects.
-- Row Level Security (RLS) remains enforced on every table.

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on table
  public.profiles,
  public.journals,
  public.journal_members,
  public.journal_settings,
  public.pages,
  public.elements,
  public.element_history
to authenticated, service_role;

grant usage, select on all sequences in schema public to authenticated, service_role;
