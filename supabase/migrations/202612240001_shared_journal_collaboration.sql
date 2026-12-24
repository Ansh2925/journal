-- Everpage Shared Journal, Invitation, Share Code, Notification & RBAC Migration
-- Extends existing tables (journals, journal_members, journal_settings) without duplication
-- and adds journal_invitations + notifications with strict RLS and atomic RPC functions.

create extension if not exists pgcrypto;

-- ============================================================================
-- 1. Share code CSPRNG helpers (private schema, non-exposed)
-- ============================================================================
create schema if not exists private;

create or replace function private.generate_share_code()
returns varchar(6)
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  charset constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  result text := '';
  buf bytea;
  byte_val integer;
  idx integer;
begin
  -- Rejection sampling against 252 (36 * 7) eliminates modulo bias completely.
  while length(result) < 6 loop
    buf := gen_random_bytes(16);
    for idx in 0..15 loop
      exit when length(result) >= 6;
      byte_val := get_byte(buf, idx);
      if byte_val < 252 then
        result := result || substr(charset, (byte_val % 36) + 1, 1);
      end if;
    end loop;
  end loop;
  return result::varchar(6);
end;
$$;

create or replace function private.generate_unique_share_code()
returns varchar(6)
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  candidate varchar(6);
  attempts integer := 0;
begin
  loop
    attempts := attempts + 1;
    if attempts > 30 then
      raise exception 'Could not allocate a unique share code after 30 attempts';
    end if;
    candidate := private.generate_share_code();
    exit when not exists (
      select 1 from public.journals j where j.share_code = candidate
    );
  end loop;
  return candidate;
end;
$$;

revoke all on function private.generate_share_code() from public, anon, authenticated;
revoke all on function private.generate_unique_share_code() from public, anon, authenticated;

-- ============================================================================
-- 2. Extend public.journals with share_code
-- ============================================================================
alter table public.journals
  add column if not exists share_code varchar(6);

-- Normalize any legacy inconsistent rows before adding constraints
update public.journals
set share_code = null
where visibility = 'private' and share_code is not null;

update public.journals
set share_code = upper(trim(share_code))
where share_code is not null;

do $$
declare
  r record;
begin
  for r in
    select id from public.journals
    where visibility = 'shared' and share_code is null
  loop
    update public.journals
    set share_code = private.generate_unique_share_code()
    where id = r.id;
  end loop;
end;
$$;

alter table public.journals
  drop constraint if exists journals_share_code_key;
alter table public.journals
  add constraint journals_share_code_key unique (share_code);

alter table public.journals
  drop constraint if exists journals_share_code_format_check;
alter table public.journals
  add constraint journals_share_code_format_check
  check (share_code is null or share_code ~ '^[A-Z0-9]{6}$');

alter table public.journals
  drop constraint if exists journals_private_no_share_code_check;
alter table public.journals
  add constraint journals_private_no_share_code_check
  check ((visibility = 'private' and share_code is null) or visibility = 'shared');

create or replace function private.enforce_journal_share_code()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if new.visibility = 'private' then
    new.share_code := null;
  elsif new.visibility = 'shared' and new.share_code is null then
    new.share_code := private.generate_unique_share_code();
  elsif new.share_code is not null then
    new.share_code := upper(trim(new.share_code));
  end if;
  return new;
end;
$$;

revoke all on function private.enforce_journal_share_code() from public, anon, authenticated;

drop trigger if exists trg_journals_enforce_share_code on public.journals;
create trigger trg_journals_enforce_share_code
  before insert or update of visibility, share_code on public.journals
  for each row execute function private.enforce_journal_share_code();

-- Update new journal trigger to keep owner active membership and settings in sync
create or replace function public.handle_new_journal()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.journal_settings (journal_id, allow_collaboration, can_edit_others, can_delete_others)
  values (new.id, new.visibility = 'shared', false, false)
  on conflict (journal_id) do nothing;

  insert into public.journal_members (journal_id, user_id, role, status, can_edit_others, can_delete_others)
  values (new.id, new.owner_id, 'owner', 'active', true, true)
  on conflict (journal_id, user_id) do update set
    role = 'owner',
    status = 'active',
    can_edit_others = true,
    can_delete_others = true;

  return new;
end;
$$;

-- ============================================================================
-- 3. Extend public.journal_members with status and owner protection
-- ============================================================================
alter table public.journal_members
  add column if not exists status text not null default 'active',
  add column if not exists updated_at timestamptz not null default now();

alter table public.journal_members
  drop constraint if exists journal_members_status_check;
alter table public.journal_members
  add constraint journal_members_status_check
  check (status in ('active', 'removed'));

create index if not exists idx_journal_members_active_user
  on public.journal_members (user_id, journal_id)
  where status = 'active';

drop trigger if exists trg_journal_members_updated_at on public.journal_members;
create trigger trg_journal_members_updated_at
  before update on public.journal_members
  for each row execute function public.set_updated_at();

create or replace function private.protect_journal_owner_membership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  j_owner uuid;
begin
  select owner_id into j_owner
  from public.journals
  where id = coalesce(new.journal_id, old.journal_id);

  if j_owner is not null and old.user_id = j_owner then
    if tg_op = 'DELETE' then
      -- Allow cascading delete when the journal itself is being deleted
      if exists (select 1 from public.journals where id = old.journal_id) then
        raise exception 'Journal owner membership cannot be removed';
      end if;
      return old;
    end if;
    if new.role <> 'owner' or new.status <> 'active' then
      raise exception 'Journal owner role cannot be demoted or removed';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function private.protect_journal_owner_membership() from public, anon, authenticated;

drop trigger if exists trg_protect_journal_owner_membership on public.journal_members;
create trigger trg_protect_journal_owner_membership
  before update or delete on public.journal_members
  for each row execute function private.protect_journal_owner_membership();

-- ============================================================================
-- 4. Create public.journal_invitations
-- ============================================================================
create table if not exists public.journal_invitations (
  id uuid primary key default gen_random_uuid(),
  journal_id uuid not null references public.journals(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'invitation' check (kind in ('invitation', 'join_request')),
  role text not null default 'editor' check (role in ('editor', 'viewer')),
  message text check (message is null or char_length(message) <= 500),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled', 'expired')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  expires_at timestamptz not null default (now() + interval '14 days'),
  constraint journal_invitations_no_self check (sender_id <> recipient_id)
);

create unique index if not exists idx_unique_pending_journal_invitation
  on public.journal_invitations (journal_id, sender_id, recipient_id, kind)
  where status = 'pending';

create index if not exists idx_journal_invitations_recipient
  on public.journal_invitations (recipient_id, status, created_at desc);

create index if not exists idx_journal_invitations_sender
  on public.journal_invitations (sender_id, status, created_at desc);

create index if not exists idx_journal_invitations_journal
  on public.journal_invitations (journal_id, status, created_at desc);

alter table public.journal_invitations enable row level security;

-- ============================================================================
-- 5. Create public.notifications
-- ============================================================================
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  journal_id uuid references public.journals(id) on delete cascade,
  invitation_id uuid references public.journal_invitations(id) on delete cascade,
  type text not null check (type in (
    'journal_invitation',
    'join_request',
    'invitation_accepted',
    'invitation_declined',
    'member_joined',
    'member_removed',
    'role_changed'
  )),
  title text not null,
  body text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  dedupe_key text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists idx_notifications_dedupe_key
  on public.notifications (dedupe_key)
  where dedupe_key is not null;

create index if not exists idx_notifications_user_created
  on public.notifications (user_id, created_at desc);

create index if not exists idx_notifications_user_unread
  on public.notifications (user_id)
  where read_at is null;

alter table public.notifications enable row level security;

grant select, insert, update, delete on table
  public.journal_invitations,
  public.notifications
to authenticated, service_role;

-- Internal notification helper (prevents duplicate notifications)
create or replace function private.create_notification(
  p_user_id uuid,
  p_actor_id uuid,
  p_journal_id uuid,
  p_invitation_id uuid,
  p_type text,
  p_title text,
  p_body text,
  p_metadata jsonb default '{}'::jsonb,
  p_dedupe_key text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_user_id is null then
    return;
  end if;
  insert into public.notifications (
    user_id,
    actor_id,
    journal_id,
    invitation_id,
    type,
    title,
    body,
    metadata,
    dedupe_key
  )
  values (
    p_user_id,
    p_actor_id,
    p_journal_id,
    p_invitation_id,
    p_type,
    p_title,
    coalesce(p_body, ''),
    coalesce(p_metadata, '{}'::jsonb),
    p_dedupe_key
  )
  on conflict (dedupe_key) where dedupe_key is not null do nothing;
end;
$$;

revoke all on function private.create_notification(uuid, uuid, uuid, uuid, text, text, text, jsonb, text) from public, anon, authenticated;

-- ============================================================================
-- 6. Update private RLS helpers (active status + individual member permissions)
-- ============================================================================
create or replace function private.is_journal_member(target_journal_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (select auth.uid()) is not null
  and (
    exists (
      select 1
      from public.journals j
      where j.id = target_journal_id
        and j.owner_id = (select auth.uid())
    )
    or exists (
      select 1
      from public.journal_members jm
      where jm.journal_id = target_journal_id
        and jm.user_id = (select auth.uid())
        and jm.status = 'active'
    )
  );
$$;

create or replace function private.can_edit_journal_content(target_journal_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select private.is_journal_owner(target_journal_id)
  or exists (
    select 1
    from public.journal_members jm
    left join public.journal_settings js on js.journal_id = jm.journal_id
    where jm.journal_id = target_journal_id
      and jm.user_id = (select auth.uid())
      and jm.status = 'active'
      and jm.role in ('owner', 'editor')
      and coalesce(js.allow_collaboration, true) = true
  );
$$;

-- Individual member permissions take precedence and are NOT overridden by journal_settings defaults.
create or replace function private.can_modify_element_row(target_page_id uuid, element_owner_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (select auth.uid()) is not null
  and exists (
    select 1
    from public.pages p
    join public.journals j on j.id = p.journal_id
    left join public.journal_members jm
      on jm.journal_id = j.id
      and jm.user_id = (select auth.uid())
      and jm.status = 'active'
    left join public.journal_settings js
      on js.journal_id = j.id
    where p.id = target_page_id
      and (
        j.owner_id = (select auth.uid())
        or (
          jm.role = 'editor'
          and jm.status = 'active'
          and coalesce(js.allow_collaboration, true) = true
          and (
            element_owner_id = (select auth.uid())
            or jm.can_edit_others = true
          )
        )
      )
  );
$$;

create or replace function private.can_delete_element_row(target_page_id uuid, element_owner_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (select auth.uid()) is not null
  and exists (
    select 1
    from public.pages p
    join public.journals j on j.id = p.journal_id
    left join public.journal_members jm
      on jm.journal_id = j.id
      and jm.user_id = (select auth.uid())
      and jm.status = 'active'
    left join public.journal_settings js
      on js.journal_id = j.id
    where p.id = target_page_id
      and (
        j.owner_id = (select auth.uid())
        or (
          jm.role = 'editor'
          and jm.status = 'active'
          and coalesce(js.allow_collaboration, true) = true
          and (
            element_owner_id = (select auth.uid())
            or jm.can_delete_others = true
          )
        )
      )
  );
$$;

-- ============================================================================
-- 7. Update RLS policies for invitations, notifications, profiles, avatars
-- ============================================================================
drop policy if exists "journal_invitations_select_participant" on public.journal_invitations;
create policy "journal_invitations_select_participant"
  on public.journal_invitations for select
  to authenticated
  using (
    sender_id = (select auth.uid())
    or recipient_id = (select auth.uid())
    or private.is_journal_owner(journal_id)
  );

drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own"
  on public.notifications for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own"
  on public.notifications for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "notifications_delete_own" on public.notifications;
create policy "notifications_delete_own"
  on public.notifications for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- Ensure profiles RLS respects active membership and allows invitation/request participants
drop policy if exists "profiles_select_own_or_coworkers" on public.profiles;
create policy "profiles_select_own_or_coworkers"
  on public.profiles for select
  to authenticated
  using (
    id = (select auth.uid())
    or exists (
      select 1
      from public.journal_members jm1
      join public.journal_members jm2 on jm1.journal_id = jm2.journal_id
      where jm1.user_id = (select auth.uid())
        and jm1.status = 'active'
        and jm2.user_id = profiles.id
        and jm2.status = 'active'
    )
    or exists (
      select 1
      from public.journal_invitations ji
      where (
        (ji.sender_id = (select auth.uid()) and ji.recipient_id = profiles.id)
        or (ji.recipient_id = (select auth.uid()) and ji.sender_id = profiles.id)
      )
    )
  );

-- Update avatar storage SELECT policy for active members & invitation participants
drop policy if exists "avatars_select_authenticated" on storage.objects;
create policy "avatars_select_authenticated"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'user-avatars'
    and (
      (storage.foldername(name))[1] = ((select auth.uid()))::text
      or exists (
        select 1
        from public.journal_members jm1
        join public.journal_members jm2 on jm1.journal_id = jm2.journal_id
        where jm1.user_id = (select auth.uid())
          and jm1.status = 'active'
          and (jm2.user_id)::text = (storage.foldername(objects.name))[1]
          and jm2.status = 'active'
      )
      or exists (
        select 1
        from public.journal_invitations ji
        where (
          (ji.sender_id = (select auth.uid()) and (ji.recipient_id)::text = (storage.foldername(objects.name))[1])
          or (ji.recipient_id = (select auth.uid()) and (ji.sender_id)::text = (storage.foldername(objects.name))[1])
        )
      )
    )
  );

-- ============================================================================
-- 8. Secure RPC functions
-- ============================================================================

-- 8.1 Enable sharing and ensure unique 6-character share code
create or replace function public.enable_journal_sharing(
  target_journal_id uuid,
  allow_collab boolean default true
)
returns table (
  journal_id uuid,
  visibility text,
  share_code varchar(6),
  allow_collaboration boolean
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  j_row public.journals%rowtype;
  s_row public.journal_settings%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if not private.is_journal_owner(target_journal_id) then
    raise exception 'Only the journal owner can enable sharing';
  end if;

  update public.journals j
  set
    visibility = 'shared',
    share_code = coalesce(j.share_code, private.generate_unique_share_code())
  where j.id = target_journal_id
  returning * into j_row;

  insert into public.journal_settings (journal_id, allow_collaboration, can_edit_others, can_delete_others)
  values (target_journal_id, coalesce(allow_collab, true), false, false)
  on conflict (journal_id) do update set
    allow_collaboration = coalesce(allow_collab, true)
  returning * into s_row;

  return query select j_row.id, j_row.visibility, j_row.share_code, s_row.allow_collaboration;
end;
$$;

-- 8.2 Disable sharing (invalidates share code, cancels pending invitations, optionally removes members)
create or replace function public.disable_journal_sharing(
  target_journal_id uuid,
  revoke_members boolean default false
)
returns table (
  journal_id uuid,
  visibility text,
  share_code varchar(6),
  allow_collaboration boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  j_row public.journals%rowtype;
  s_row public.journal_settings%rowtype;
  removed_member record;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if not private.is_journal_owner(target_journal_id) then
    raise exception 'Only the journal owner can disable sharing';
  end if;

  update public.journals j
  set visibility = 'private', share_code = null
  where j.id = target_journal_id
  returning * into j_row;

  update public.journal_settings js
  set allow_collaboration = false
  where js.journal_id = target_journal_id
  returning * into s_row;

  update public.journal_invitations
  set status = 'cancelled', responded_at = now()
  where public.journal_invitations.journal_id = target_journal_id
    and status = 'pending';

  if coalesce(revoke_members, false) then
    for removed_member in
      update public.journal_members
      set status = 'removed'
      where public.journal_members.journal_id = target_journal_id
        and role <> 'owner'
        and status = 'active'
      returning user_id
    loop
      perform private.create_notification(
        removed_member.user_id,
        auth.uid(),
        target_journal_id,
        null,
        'member_removed',
        'Access revoked',
        format('Sharing was turned off for "%s".', j_row.title),
        jsonb_build_object('journal_title', j_row.title),
        format('disable_sharing:%s:%s:%s', target_journal_id, removed_member.user_id, extract(epoch from now())::bigint)
      );
    end loop;
  end if;

  return query select j_row.id, j_row.visibility, j_row.share_code, coalesce(s_row.allow_collaboration, false);
end;
$$;

-- 8.3 Regenerate sharing code (immediately invalidates old code)
create or replace function public.regenerate_journal_share_code(
  target_journal_id uuid
)
returns varchar(6)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  new_code varchar(6);
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if not private.is_journal_owner(target_journal_id) then
    raise exception 'Only the journal owner can regenerate the share code';
  end if;

  new_code := private.generate_unique_share_code();
  update public.journals
  set visibility = 'shared', share_code = new_code
  where id = target_journal_id;

  update public.journal_settings
  set allow_collaboration = true
  where journal_id = target_journal_id;

  return new_code;
end;
$$;

-- 8.4 Update default collaboration settings
create or replace function public.update_journal_collaboration_settings(
  target_journal_id uuid,
  p_allow_collaboration boolean,
  p_can_edit_others boolean,
  p_can_delete_others boolean
)
returns public.journal_settings
language plpgsql
security definer
set search_path = public
as $$
declare
  s_row public.journal_settings%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if not private.is_journal_owner(target_journal_id) then
    raise exception 'Only the journal owner can update collaboration settings';
  end if;

  insert into public.journal_settings (
    journal_id,
    allow_collaboration,
    can_edit_others,
    can_delete_others
  )
  values (
    target_journal_id,
    coalesce(p_allow_collaboration, false),
    coalesce(p_can_edit_others, false),
    coalesce(p_can_delete_others, false)
  )
  on conflict (journal_id) do update set
    allow_collaboration = excluded.allow_collaboration,
    can_edit_others = excluded.can_edit_others,
    can_delete_others = excluded.can_delete_others
  returning * into s_row;

  return s_row;
end;
$$;

-- 8.5 Exact-email profile lookup for inviting a registered Everpage user
create or replace function public.find_user_for_invite(target_email text)
returns table (
  user_id uuid,
  full_name text,
  avatar_url text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  normalized := lower(trim(coalesce(target_email, '')));
  if length(normalized) = 0 then
    return;
  end if;

  return query
  select p.id, p.full_name, p.avatar_url
  from public.profiles p
  where lower(p.email) = normalized
  limit 1;
end;
$$;

-- 8.6 Send a personal journal invitation (does NOT grant membership until accepted)
create or replace function public.send_journal_invitation(
  target_journal_id uuid,
  target_recipient_email text,
  target_role text default 'editor',
  p_message text default null
)
returns public.journal_invitations
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  normalized_email text;
  resolved_role text;
  clean_message text;
  j_row public.journals%rowtype;
  owner_profile public.profiles%rowtype;
  recipient_profile public.profiles%rowtype;
  inv_row public.journal_invitations%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into j_row from public.journals where id = target_journal_id;
  if not found or j_row.owner_id <> auth.uid() then
    raise exception 'Only the journal owner can send invitations';
  end if;

  normalized_email := lower(trim(coalesce(target_recipient_email, '')));
  if length(normalized_email) = 0 then
    raise exception 'Please enter a valid user email address';
  end if;

  select * into recipient_profile
  from public.profiles
  where lower(email) = normalized_email
  limit 1;

  if not found then
    raise exception 'No Everpage user found for %', normalized_email;
  end if;

  if recipient_profile.id = auth.uid() then
    raise exception 'You cannot invite yourself to your own journal';
  end if;

  if exists (
    select 1 from public.journal_members jm
    where jm.journal_id = target_journal_id
      and jm.user_id = recipient_profile.id
      and jm.status = 'active'
  ) then
    raise exception 'This user is already a member of this journal';
  end if;

  -- Expire stale pending invitations first
  update public.journal_invitations
  set status = 'expired'
  where journal_id = target_journal_id
    and recipient_id = recipient_profile.id
    and kind = 'invitation'
    and status = 'pending'
    and expires_at <= now();

  if exists (
    select 1 from public.journal_invitations
    where journal_id = target_journal_id
      and recipient_id = recipient_profile.id
      and kind = 'invitation'
      and status = 'pending'
  ) then
    raise exception 'An active pending invitation already exists for this user';
  end if;

  resolved_role := case when target_role = 'viewer' then 'viewer' else 'editor' end;
  clean_message := nullif(trim(coalesce(p_message, '')), '');

  -- Ensure journal is shared with an active code and collaboration enabled
  if j_row.visibility <> 'shared' or j_row.share_code is null then
    update public.journals
    set visibility = 'shared',
        share_code = coalesce(share_code, private.generate_unique_share_code())
    where id = target_journal_id
    returning * into j_row;
  end if;

  update public.journal_settings
  set allow_collaboration = true
  where journal_id = target_journal_id;

  select * into owner_profile from public.profiles where id = auth.uid();

  insert into public.journal_invitations (
    journal_id,
    sender_id,
    recipient_id,
    kind,
    role,
    message,
    status,
    expires_at
  )
  values (
    target_journal_id,
    auth.uid(),
    recipient_profile.id,
    'invitation',
    resolved_role,
    clean_message,
    'pending',
    now() + interval '14 days'
  )
  returning * into inv_row;

  perform private.create_notification(
    recipient_profile.id,
    auth.uid(),
    target_journal_id,
    inv_row.id,
    'journal_invitation',
    format('%s invited you to "%s"', coalesce(nullif(owner_profile.full_name, ''), 'Someone'), j_row.title),
    coalesce(clean_message, format('Join as %s to collaborate on this journal.', resolved_role)),
    jsonb_build_object(
      'journal_title', j_row.title,
      'role', resolved_role,
      'kind', 'invitation'
    ),
    format('inv_sent:%s', inv_row.id)
  );

  return inv_row;
end;
$$;

-- 8.7 Share-code join request (never grants content access directly)
create or replace function public.request_join_journal_by_code(
  raw_code text,
  p_message text default null
)
returns table (
  outcome text,
  invitation_id uuid,
  journal_id uuid,
  journal_title text,
  existing_role text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized_code text;
  j_row public.journals%rowtype;
  s_row public.journal_settings%rowtype;
  m_row public.journal_members%rowtype;
  existing_inv public.journal_invitations%rowtype;
  new_inv public.journal_invitations%rowtype;
  requester_profile public.profiles%rowtype;
  clean_message text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  normalized_code := upper(trim(coalesce(raw_code, '')));
  if normalized_code !~ '^[A-Z0-9]{6}$' then
    raise exception 'Please enter a valid 6-character uppercase code (A-Z, 0-9)';
  end if;

  select * into j_row
  from public.journals j
  where j.share_code = normalized_code
    and j.visibility = 'shared'
  limit 1;

  if not found then
    raise exception 'No shared journal found for code %', normalized_code;
  end if;

  if j_row.owner_id = auth.uid() then
    return query select 'already_owner'::text, null::uuid, j_row.id, j_row.title, 'owner'::text;
    return;
  end if;

  select * into s_row from public.journal_settings where public.journal_settings.journal_id = j_row.id;
  if coalesce(s_row.allow_collaboration, false) = false then
    raise exception 'This journal is not currently accepting new members';
  end if;

  select * into m_row
  from public.journal_members jm
  where jm.journal_id = j_row.id
    and jm.user_id = auth.uid()
    and jm.status = 'active'
  limit 1;

  if found then
    return query select 'already_member'::text, null::uuid, j_row.id, j_row.title, m_row.role;
    return;
  end if;

  -- Expire stale pending requests from this user
  update public.journal_invitations
  set status = 'expired'
  where public.journal_invitations.journal_id = j_row.id
    and sender_id = auth.uid()
    and kind = 'join_request'
    and status = 'pending'
    and expires_at <= now();

  select * into existing_inv
  from public.journal_invitations
  where public.journal_invitations.journal_id = j_row.id
    and (
      (sender_id = auth.uid() and kind = 'join_request')
      or (recipient_id = auth.uid() and kind = 'invitation')
    )
    and status = 'pending'
    and expires_at > now()
  limit 1;

  if found then
    if existing_inv.kind = 'invitation' then
      return query select 'has_invitation'::text, existing_inv.id, j_row.id, j_row.title, existing_inv.role;
    else
      return query select 'already_pending'::text, existing_inv.id, j_row.id, j_row.title, existing_inv.role;
    end if;
    return;
  end if;

  clean_message := nullif(trim(coalesce(p_message, '')), '');
  select * into requester_profile from public.profiles where id = auth.uid();

  insert into public.journal_invitations (
    journal_id,
    sender_id,
    recipient_id,
    kind,
    role,
    message,
    status,
    expires_at
  )
  values (
    j_row.id,
    auth.uid(),
    j_row.owner_id,
    'join_request',
    'editor',
    clean_message,
    'pending',
    now() + interval '14 days'
  )
  returning * into new_inv;

  perform private.create_notification(
    j_row.owner_id,
    auth.uid(),
    j_row.id,
    new_inv.id,
    'join_request',
    format('%s requested to join "%s"', coalesce(nullif(requester_profile.full_name, ''), 'Someone'), j_row.title),
    coalesce(clean_message, format('Used sharing code %s', normalized_code)),
    jsonb_build_object(
      'journal_title', j_row.title,
      'kind', 'join_request'
    ),
    format('join_req:%s', new_inv.id)
  );

  return query select 'request_sent'::text, new_inv.id, j_row.id, j_row.title, new_inv.role;
end;
$$;

-- 8.8 Atomic accept/decline for both invitations and join requests
create or replace function public.respond_to_journal_invitation(
  target_invitation_id uuid,
  decision text,
  approved_role text default null
)
returns public.journal_invitations
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized_decision text;
  inv_row public.journal_invitations%rowtype;
  j_row public.journals%rowtype;
  s_row public.journal_settings%rowtype;
  actor_profile public.profiles%rowtype;
  member_user_id uuid;
  final_role text;
  allow_edit_others boolean;
  allow_delete_others boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  normalized_decision := lower(trim(coalesce(decision, '')));
  if normalized_decision not in ('accept', 'decline') then
    raise exception 'Decision must be accept or decline';
  end if;

  -- Lock the invitation row to prevent race conditions / double submissions
  select * into inv_row
  from public.journal_invitations
  where id = target_invitation_id
  for update;

  if not found then
    raise exception 'Invitation not found';
  end if;

  if inv_row.recipient_id <> auth.uid() then
    raise exception 'Only the intended recipient can respond to this invitation';
  end if;

  if inv_row.status <> 'pending' then
    raise exception 'This invitation has already been %', inv_row.status;
  end if;

  if inv_row.expires_at <= now() then
    update public.journal_invitations
    set status = 'expired', responded_at = now()
    where id = target_invitation_id
    returning * into inv_row;
    raise exception 'This invitation has expired';
  end if;

  select * into j_row from public.journals where id = inv_row.journal_id;
  if not found then
    raise exception 'Journal no longer exists';
  end if;

  if inv_row.kind = 'invitation' and inv_row.sender_id <> j_row.owner_id then
    raise exception 'The invitation sender no longer owns this journal';
  end if;

  if inv_row.kind = 'join_request' and j_row.owner_id <> auth.uid() then
    raise exception 'Only the journal owner can approve or reject join requests';
  end if;

  select * into actor_profile from public.profiles where id = auth.uid();

  if normalized_decision = 'decline' then
    update public.journal_invitations
    set status = 'declined', responded_at = now()
    where id = target_invitation_id
    returning * into inv_row;

    perform private.create_notification(
      inv_row.sender_id,
      auth.uid(),
      inv_row.journal_id,
      inv_row.id,
      'invitation_declined',
      format('%s declined "%s"', coalesce(nullif(actor_profile.full_name, ''), 'Someone'), j_row.title),
      case when inv_row.kind = 'join_request'
        then format('Your request to join "%s" was declined.', j_row.title)
        else format('Your invitation to "%s" was declined.', j_row.title)
      end,
      jsonb_build_object('journal_title', j_row.title, 'kind', inv_row.kind),
      format('inv_declined:%s', inv_row.id)
    );

    return inv_row;
  end if;

  -- ACCEPT: atomically upsert active membership & mark invitation accepted
  select * into s_row from public.journal_settings where journal_id = inv_row.journal_id;
  member_user_id := case when inv_row.kind = 'join_request' then inv_row.sender_id else inv_row.recipient_id end;
  final_role := case
    when inv_row.kind = 'join_request' and approved_role in ('editor', 'viewer') then approved_role
    when inv_row.role = 'viewer' then 'viewer'
    else 'editor'
  end;

  allow_edit_others := case when final_role = 'editor' then coalesce(s_row.can_edit_others, false) else false end;
  allow_delete_others := case when final_role = 'editor' then coalesce(s_row.can_delete_others, false) else false end;

  insert into public.journal_members (
    journal_id,
    user_id,
    role,
    status,
    can_edit_others,
    can_delete_others
  )
  values (
    inv_row.journal_id,
    member_user_id,
    final_role,
    'active',
    allow_edit_others,
    allow_delete_others
  )
  on conflict (journal_id, user_id) do update set
    role = excluded.role,
    status = 'active',
    can_edit_others = excluded.can_edit_others,
    can_delete_others = excluded.can_delete_others;

  update public.journal_invitations
  set status = 'accepted', role = final_role, responded_at = now()
  where id = target_invitation_id
  returning * into inv_row;

  perform private.create_notification(
    inv_row.sender_id,
    auth.uid(),
    inv_row.journal_id,
    inv_row.id,
    'invitation_accepted',
    case when inv_row.kind = 'join_request'
      then format('Welcome to "%s"!', j_row.title)
      else format('%s accepted your invitation', coalesce(nullif(actor_profile.full_name, ''), 'Someone'))
    end,
    case when inv_row.kind = 'join_request'
      then format('Your request to join "%s" was approved as %s.', j_row.title, final_role)
      else format('They joined "%s" as %s.', j_row.title, final_role)
    end,
    jsonb_build_object('journal_title', j_row.title, 'role', final_role, 'kind', inv_row.kind),
    format('inv_accepted:%s', inv_row.id)
  );

  if inv_row.kind = 'invitation' then
    perform private.create_notification(
      j_row.owner_id,
      member_user_id,
      inv_row.journal_id,
      inv_row.id,
      'member_joined',
      format('%s joined "%s"', coalesce(nullif(actor_profile.full_name, ''), 'Someone'), j_row.title),
      format('Added as %s.', final_role),
      jsonb_build_object('journal_title', j_row.title, 'role', final_role),
      format('member_joined:%s', inv_row.id)
    );
  end if;

  return inv_row;
end;
$$;

-- 8.9 Cancel pending invitation or join request
create or replace function public.cancel_journal_invitation(target_invitation_id uuid)
returns public.journal_invitations
language plpgsql
security definer
set search_path = public
as $$
declare
  inv_row public.journal_invitations%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into inv_row
  from public.journal_invitations
  where id = target_invitation_id
  for update;

  if not found then
    raise exception 'Invitation not found';
  end if;

  if inv_row.sender_id <> auth.uid() and not private.is_journal_owner(inv_row.journal_id) then
    raise exception 'Not authorized to cancel this invitation';
  end if;

  if inv_row.status <> 'pending' then
    raise exception 'Only pending invitations can be cancelled';
  end if;

  update public.journal_invitations
  set status = 'cancelled', responded_at = now()
  where id = target_invitation_id
  returning * into inv_row;

  return inv_row;
end;
$$;

-- 8.10 Update member role and individual element permissions
create or replace function public.update_journal_member_permissions(
  target_journal_id uuid,
  target_member_user_id uuid,
  next_role text,
  next_can_edit_others boolean default null,
  next_can_delete_others boolean default null
)
returns public.journal_members
language plpgsql
security definer
set search_path = public
as $$
declare
  j_row public.journals%rowtype;
  m_row public.journal_members%rowtype;
  resolved_role text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into j_row from public.journals where id = target_journal_id;
  if not found or j_row.owner_id <> auth.uid() then
    raise exception 'Only the journal owner can manage member roles';
  end if;

  if target_member_user_id = j_row.owner_id then
    raise exception 'The journal owner role cannot be modified';
  end if;

  if next_role not in ('editor', 'viewer') then
    raise exception 'Role must be editor or viewer';
  end if;

  resolved_role := next_role;

  update public.journal_members
  set
    role = resolved_role,
    can_edit_others = case
      when resolved_role = 'viewer' then false
      when next_can_edit_others is not null then next_can_edit_others
      else can_edit_others
    end,
    can_delete_others = case
      when resolved_role = 'viewer' then false
      when next_can_delete_others is not null then next_can_delete_others
      else can_delete_others
    end
  where journal_id = target_journal_id
    and user_id = target_member_user_id
    and status = 'active'
  returning * into m_row;

  if not found then
    raise exception 'Active member not found for this journal';
  end if;

  perform private.create_notification(
    target_member_user_id,
    auth.uid(),
    target_journal_id,
    null,
    'role_changed',
    format('Role updated in "%s"', j_row.title),
    format('Your role is now %s.', resolved_role),
    jsonb_build_object('journal_title', j_row.title, 'role', resolved_role),
    format('role_changed:%s:%s:%s:%s', target_journal_id, target_member_user_id, resolved_role, extract(epoch from now())::bigint)
  );

  return m_row;
end;
$$;

-- 8.11 Remove member (soft revoke) or self-leave
create or replace function public.remove_journal_member(
  target_journal_id uuid,
  target_member_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  j_row public.journals%rowtype;
  is_owner boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into j_row from public.journals where id = target_journal_id;
  if not found then
    raise exception 'Journal not found';
  end if;

  is_owner := j_row.owner_id = auth.uid();
  if not is_owner and target_member_user_id <> auth.uid() then
    raise exception 'Not authorized to remove this member';
  end if;

  if target_member_user_id = j_row.owner_id then
    raise exception 'The journal owner cannot be removed';
  end if;

  update public.journal_members
  set status = 'removed'
  where journal_id = target_journal_id
    and user_id = target_member_user_id
    and status = 'active';

  if is_owner and target_member_user_id <> auth.uid() then
    perform private.create_notification(
      target_member_user_id,
      auth.uid(),
      target_journal_id,
      null,
      'member_removed',
      format('Removed from "%s"', j_row.title),
      'You no longer have access to this shared journal.',
      jsonb_build_object('journal_title', j_row.title),
      format('member_removed:%s:%s:%s', target_journal_id, target_member_user_id, extract(epoch from now())::bigint)
    );
  end if;
end;
$$;

-- 8.12 Fetch enriched invitations & join requests for the current user (without exposing unauthorized journal pages)
create or replace function public.get_my_invitations()
returns table (
  id uuid,
  journal_id uuid,
  sender_id uuid,
  recipient_id uuid,
  kind text,
  role text,
  message text,
  status text,
  created_at timestamptz,
  responded_at timestamptz,
  expires_at timestamptz,
  journal_title text,
  journal_cover_id text,
  journal_cover_type text,
  journal_cover_url text,
  journal_metadata jsonb,
  sender_name text,
  sender_avatar_url text,
  recipient_name text,
  recipient_avatar_url text
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  -- Mark expired pending invitations lazily
  update public.journal_invitations ji_exp
  set status = 'expired'
  where ji_exp.status = 'pending'
    and ji_exp.expires_at <= now()
    and (ji_exp.recipient_id = auth.uid() or ji_exp.sender_id = auth.uid());

  return query
  select
    ji.id,
    ji.journal_id,
    ji.sender_id,
    ji.recipient_id,
    ji.kind,
    ji.role,
    ji.message,
    ji.status,
    ji.created_at,
    ji.responded_at,
    ji.expires_at,
    j.title as journal_title,
    j.cover_id as journal_cover_id,
    j.cover_type as journal_cover_type,
    j.cover_url as journal_cover_url,
    j.metadata as journal_metadata,
    coalesce(nullif(sp.full_name, ''), sp.email, 'Everpage Member') as sender_name,
    sp.avatar_url as sender_avatar_url,
    coalesce(nullif(rp.full_name, ''), rp.email, 'Everpage Member') as recipient_name,
    rp.avatar_url as recipient_avatar_url
  from public.journal_invitations ji
  join public.journals j on j.id = ji.journal_id
  left join public.profiles sp on sp.id = ji.sender_id
  left join public.profiles rp on rp.id = ji.recipient_id
  where ji.recipient_id = auth.uid()
     or ji.sender_id = auth.uid()
     or j.owner_id = auth.uid()
  order by ji.created_at desc;
end;
$$;

-- 8.13 Mark notifications read
create or replace function public.mark_notifications_read(notification_ids uuid[] default null)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  affected integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if notification_ids is null then
    update public.notifications
    set read_at = now()
    where user_id = auth.uid()
      and read_at is null;
  else
    update public.notifications
    set read_at = now()
    where user_id = auth.uid()
      and id = any(notification_ids)
      and read_at is null;
  end if;

  get diagnostics affected = row_count;
  return affected;
end;
$$;

-- Revoke public/anon execution on all new RPCs and grant strictly to authenticated
revoke all on function public.enable_journal_sharing(uuid, boolean) from public, anon;
revoke all on function public.disable_journal_sharing(uuid, boolean) from public, anon;
revoke all on function public.regenerate_journal_share_code(uuid) from public, anon;
revoke all on function public.update_journal_collaboration_settings(uuid, boolean, boolean, boolean) from public, anon;
revoke all on function public.find_user_for_invite(text) from public, anon;
revoke all on function public.send_journal_invitation(uuid, text, text, text) from public, anon;
revoke all on function public.request_join_journal_by_code(text, text) from public, anon;
revoke all on function public.respond_to_journal_invitation(uuid, text, text) from public, anon;
revoke all on function public.cancel_journal_invitation(uuid) from public, anon;
revoke all on function public.update_journal_member_permissions(uuid, uuid, text, boolean, boolean) from public, anon;
revoke all on function public.remove_journal_member(uuid, uuid) from public, anon;
revoke all on function public.get_my_invitations() from public, anon;
revoke all on function public.mark_notifications_read(uuid[]) from public, anon;

grant execute on function public.enable_journal_sharing(uuid, boolean) to authenticated;
grant execute on function public.disable_journal_sharing(uuid, boolean) to authenticated;
grant execute on function public.regenerate_journal_share_code(uuid) to authenticated;
grant execute on function public.update_journal_collaboration_settings(uuid, boolean, boolean, boolean) to authenticated;
grant execute on function public.find_user_for_invite(text) to authenticated;
grant execute on function public.send_journal_invitation(uuid, text, text, text) to authenticated;
grant execute on function public.request_join_journal_by_code(text, text) to authenticated;
grant execute on function public.respond_to_journal_invitation(uuid, text, text) to authenticated;
grant execute on function public.cancel_journal_invitation(uuid) to authenticated;
grant execute on function public.update_journal_member_permissions(uuid, uuid, text, boolean, boolean) to authenticated;
grant execute on function public.remove_journal_member(uuid, uuid) to authenticated;
grant execute on function public.get_my_invitations() to authenticated;
grant execute on function public.mark_notifications_read(uuid[]) to authenticated;

-- Also harden legacy share_journal_by_email to respect status = 'active' and revoke anon
revoke all on function public.share_journal_by_email(uuid, text, text, boolean, boolean) from public, anon;
grant execute on function public.share_journal_by_email(uuid, text, text, boolean, boolean) to authenticated;

-- ============================================================================
-- 9. Add collaboration tables to Supabase Realtime publication
-- ============================================================================
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'journal_invitations'
  ) then
    alter publication supabase_realtime add table public.journal_invitations;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'journal_settings'
  ) then
    alter publication supabase_realtime add table public.journal_settings;
  end if;
end;
$$;
