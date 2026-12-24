-- Add covering indexes for notifications foreign keys and update legacy share_journal_by_email RPC
create index if not exists idx_notifications_actor_id on public.notifications (actor_id);
create index if not exists idx_notifications_journal_id on public.notifications (journal_id);
create index if not exists idx_notifications_invitation_id on public.notifications (invitation_id);

create or replace function public.share_journal_by_email(
  target_journal_id uuid,
  target_email text,
  target_role text default 'viewer'::text,
  edit_others boolean default false,
  delete_others boolean default false
)
returns table(
  user_id uuid,
  full_name text,
  email text,
  avatar_url text,
  role text,
  joined_at timestamp with time zone
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  normalized_email text;
  target_profile public.profiles%rowtype;
  resolved_role text;
  membership public.journal_members%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if not private.is_journal_owner(target_journal_id) then
    raise exception 'Only journal owners can manage sharing';
  end if;

  normalized_email := lower(trim(coalesce(target_email, '')));
  if length(normalized_email) = 0 then
    raise exception 'A valid collaborator email is required';
  end if;

  select * into target_profile
  from public.profiles p
  where lower(p.email) = normalized_email
  limit 1;

  if not found then
    raise exception 'No registered journal user found for %', normalized_email;
  end if;

  if target_profile.id = auth.uid() then
    raise exception 'You are already the owner of this journal';
  end if;

  resolved_role := case when target_role = 'editor' then 'editor' else 'viewer' end;

  insert into public.journal_members (
    journal_id, user_id, role, status, can_edit_others, can_delete_others
  )
  values (
    target_journal_id,
    target_profile.id,
    resolved_role,
    'active',
    case when resolved_role = 'editor' then coalesce(edit_others, false) else false end,
    case when resolved_role = 'editor' then coalesce(delete_others, false) else false end
  )
  on conflict (journal_id, user_id) do update set
    role = excluded.role,
    status = 'active',
    can_edit_others = excluded.can_edit_others,
    can_delete_others = excluded.can_delete_others
  returning * into membership;

  update public.journals
  set visibility = 'shared',
      share_code = coalesce(share_code, private.generate_unique_share_code())
  where id = target_journal_id;

  update public.journal_settings
  set allow_collaboration = true
  where journal_id = target_journal_id;

  return query
  select
    target_profile.id,
    target_profile.full_name,
    target_profile.email,
    target_profile.avatar_url,
    membership.role,
    membership.joined_at;
end;
$$;
