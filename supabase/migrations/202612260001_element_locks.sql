-- Real-Time Element Locking for Shared Journals
-- Creates public.element_locks, RLS policies, atomic RPCs, Realtime publication,
-- and server-side lock enforcement for shared journal element mutations.

-- ============================================================================
-- 1. Create public.element_locks table
-- ============================================================================
create table if not exists public.element_locks (
  id uuid primary key default gen_random_uuid(),
  journal_id uuid not null references public.journals(id) on delete cascade,
  element_id uuid not null references public.elements(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  locked_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 seconds'),
  updated_at timestamptz not null default now(),
  constraint element_locks_element_id_key unique (element_id)
);

-- Ensure DELETE events broadcast full row (including element_id & journal_id) over Realtime
alter table public.element_locks replica identity full;

create index if not exists idx_element_locks_journal
  on public.element_locks (journal_id);

create index if not exists idx_element_locks_user
  on public.element_locks (user_id);

create index if not exists idx_element_locks_expires_at
  on public.element_locks (expires_at);

drop trigger if exists trg_element_locks_updated_at on public.element_locks;
create trigger trg_element_locks_updated_at
  before update on public.element_locks
  for each row execute function public.set_updated_at();

alter table public.element_locks enable row level security;

-- Read-only table privilege for authenticated (writes go exclusively through atomic RPCs);
-- service_role retains full access.
revoke all on table public.element_locks from public, anon;
grant select on table public.element_locks to authenticated;
grant select, insert, update, delete on table public.element_locks to service_role;

drop policy if exists "element_locks_select_member" on public.element_locks;
create policy "element_locks_select_member"
  on public.element_locks for select
  to authenticated
  using (private.is_journal_member(journal_id));

-- ============================================================================
-- 2. Private lock-checking helpers & server-side element mutation guard
-- ============================================================================
create or replace function private.is_element_locked_by_other(target_element_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.element_locks el
    where el.element_id = target_element_id
      and el.user_id <> (select auth.uid())
      and el.expires_at > now()
  );
$$;

revoke all on function private.is_element_locked_by_other(uuid) from public, anon;
grant execute on function private.is_element_locked_by_other(uuid) to authenticated;

-- Update element RLS policies so an element actively locked by another user cannot be modified or deleted
drop policy if exists "elements_update_authorized" on public.elements;
create policy "elements_update_authorized"
  on public.elements for update
  to authenticated
  using (
    private.can_modify_element_row(page_id, user_id)
    and not private.is_element_locked_by_other(id)
  )
  with check (
    private.can_modify_element_row(page_id, user_id)
    and not private.is_element_locked_by_other(id)
  );

drop policy if exists "elements_delete_authorized" on public.elements;
create policy "elements_delete_authorized"
  on public.elements for delete
  to authenticated
  using (
    private.can_delete_element_row(page_id, user_id)
    and not private.is_element_locked_by_other(id)
  );

-- Enforce active lock ownership on shared-journal element content/geometry updates & deletes
create or replace function private.enforce_element_lock_on_mutation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_page_id uuid;
  v_element_id uuid;
  v_is_shared boolean;
  v_is_z_only boolean := false;
  v_active_owner uuid;
begin
  v_uid := auth.uid();
  -- Allow server/admin/migration operations with no JWT context
  if v_uid is null then
    return coalesce(new, old);
  end if;

  v_element_id := old.id;
  v_page_id := old.page_id;

  -- Allow cascading deletes when parent page or journal is deleted
  if tg_op = 'DELETE' then
    if not exists (select 1 from public.pages p where p.id = v_page_id) then
      return old;
    end if;
  end if;

  select (j.visibility = 'shared' and coalesce(js.allow_collaboration, true))
  into v_is_shared
  from public.pages p
  join public.journals j on j.id = p.journal_id
  left join public.journal_settings js on js.journal_id = j.id
  where p.id = v_page_id;

  if not coalesce(v_is_shared, false) then
    return coalesce(new, old);
  end if;

  -- Check if another collaborator currently holds an active lock
  select el.user_id
  into v_active_owner
  from public.element_locks el
  where el.element_id = v_element_id
    and el.expires_at > now()
  limit 1;

  if v_active_owner is not null and v_active_owner <> v_uid then
    raise exception 'Element % is currently locked by another collaborator', v_element_id
      using errcode = '42501';
  end if;

  if tg_op = 'UPDATE' then
    v_is_z_only :=
      new.page_id = old.page_id
      and new.type = old.type
      and new.content is not distinct from old.content
      and new.position_x = old.position_x
      and new.position_y = old.position_y
      and new.width = old.width
      and new.height = old.height
      and new.rotation = old.rotation
      and new.z_index is distinct from old.z_index;

    -- Allow z_index re-indexing on unlocked sibling elements during layer ordering
    if v_is_z_only and v_active_owner is null then
      return new;
    end if;
  end if;

  -- Require valid non-expired lock owned by the mutating user
  if v_active_owner is null or v_active_owner <> v_uid then
    raise exception 'Active lock ownership is required to modify or delete shared journal element %', v_element_id
      using errcode = '42501';
  end if;

  return coalesce(new, old);
end;
$$;

revoke all on function private.enforce_element_lock_on_mutation() from public, anon, authenticated;

drop trigger if exists trg_elements_enforce_lock on public.elements;
create trigger trg_elements_enforce_lock
  before update or delete on public.elements
  for each row execute function private.enforce_element_lock_on_mutation();

-- ============================================================================
-- 3. Atomic RPC Functions for Lock Lifecycle
-- ============================================================================

-- 3.1 Acquire or renew lock atomically
create or replace function public.acquire_element_lock(
  p_journal_id uuid,
  p_element_id uuid
)
returns table (
  success boolean,
  lock_id uuid,
  journal_id uuid,
  element_id uuid,
  locked_by uuid,
  username text,
  avatar_url text,
  locked_at timestamptz,
  expires_at timestamptz,
  reason text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_now timestamptz := clock_timestamp();
  v_ttl interval := interval '30 seconds';
  v_element_page_id uuid;
  v_element_owner_id uuid;
  v_lock public.element_locks%rowtype;
  v_profile public.profiles%rowtype;
  v_attempt integer := 0;
  v_was_existing boolean := false;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if not private.is_journal_member(p_journal_id) then
    return query select
      false, null::uuid, p_journal_id, p_element_id,
      null::uuid, null::text, null::text, null::timestamptz, null::timestamptz,
      'not_authorized'::text;
    return;
  end if;

  -- Verify element belongs to this journal
  select e.page_id, e.user_id
  into v_element_page_id, v_element_owner_id
  from public.elements e
  join public.pages p on p.id = e.page_id
  where e.id = p_element_id
    and p.journal_id = p_journal_id;

  if not found then
    return query select
      false, null::uuid, p_journal_id, p_element_id,
      null::uuid, null::text, null::text, null::timestamptz, null::timestamptz,
      'element_not_found'::text;
    return;
  end if;

  if not private.can_modify_element_row(v_element_page_id, v_element_owner_id) then
    return query select
      false, null::uuid, p_journal_id, p_element_id,
      null::uuid, null::text, null::text, null::timestamptz, null::timestamptz,
      'not_authorized'::text;
    return;
  end if;

  -- Lazy cleanup of expired locks in this journal
  delete from public.element_locks el_exp
  where el_exp.journal_id = p_journal_id
    and el_exp.expires_at <= v_now
    and el_exp.element_id <> p_element_id;

  loop
    v_attempt := v_attempt + 1;

    select exists (
      select 1 from public.element_locks el_chk
      where el_chk.element_id = p_element_id
        and el_chk.user_id = v_uid
        and el_chk.expires_at > v_now
    ) into v_was_existing;

    insert into public.element_locks (
      journal_id,
      element_id,
      user_id,
      locked_at,
      expires_at,
      updated_at
    )
    values (
      p_journal_id,
      p_element_id,
      v_uid,
      v_now,
      v_now + v_ttl,
      v_now
    )
    on conflict on constraint element_locks_element_id_key do update set
      journal_id = excluded.journal_id,
      user_id = excluded.user_id,
      locked_at = case
        when public.element_locks.user_id = excluded.user_id
          and public.element_locks.expires_at > v_now
        then public.element_locks.locked_at
        else excluded.locked_at
      end,
      expires_at = excluded.expires_at,
      updated_at = v_now
    where public.element_locks.user_id = v_uid
       or public.element_locks.expires_at <= v_now
    returning * into v_lock;

    if found then
      select * into v_profile from public.profiles pr where pr.id = v_uid;
      return query select
        true,
        v_lock.id,
        v_lock.journal_id,
        v_lock.element_id,
        v_lock.user_id,
        coalesce(nullif(trim(v_profile.full_name), ''), split_part(coalesce(v_profile.email, 'Collaborator'), '@', 1), 'Collaborator'),
        v_profile.avatar_url,
        v_lock.locked_at,
        v_lock.expires_at,
        case when v_was_existing then 'renewed'::text else 'acquired'::text end;
      return;
    end if;

    -- Read active lock owner
    select * into v_lock
    from public.element_locks el_cur
    where el_cur.element_id = p_element_id
      and el_cur.expires_at > v_now;

    if found then
      select * into v_profile from public.profiles pr where pr.id = v_lock.user_id;
      return query select
        false,
        v_lock.id,
        v_lock.journal_id,
        v_lock.element_id,
        v_lock.user_id,
        coalesce(nullif(trim(v_profile.full_name), ''), split_part(coalesce(v_profile.email, 'Collaborator'), '@', 1), 'Collaborator'),
        v_profile.avatar_url,
        v_lock.locked_at,
        v_lock.expires_at,
        'locked_by_other'::text;
      return;
    end if;

    exit when v_attempt >= 3;
    v_now := clock_timestamp();
  end loop;

  return query select
    false, null::uuid, p_journal_id, p_element_id,
    null::uuid, null::text, null::text, null::timestamptz, null::timestamptz,
    'conflict_retry_failed'::text;
end;
$$;

-- 3.2 Heartbeat renewal (only succeeds if caller currently owns an unexpired lock)
create or replace function public.renew_element_lock(
  p_journal_id uuid,
  p_element_id uuid
)
returns table (
  success boolean,
  locked_by uuid,
  username text,
  avatar_url text,
  expires_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_now timestamptz := clock_timestamp();
  v_ttl interval := interval '30 seconds';
  v_lock public.element_locks%rowtype;
  v_profile public.profiles%rowtype;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if not private.can_edit_journal_content(p_journal_id) then
    return query select false, null::uuid, null::text, null::text, null::timestamptz;
    return;
  end if;

  update public.element_locks el
  set
    expires_at = v_now + v_ttl,
    updated_at = v_now
  where el.journal_id = p_journal_id
    and el.element_id = p_element_id
    and el.user_id = v_uid
    and el.expires_at > v_now
  returning * into v_lock;

  if found then
    select * into v_profile from public.profiles pr where pr.id = v_uid;
    return query select
      true,
      v_lock.user_id,
      coalesce(nullif(trim(v_profile.full_name), ''), split_part(coalesce(v_profile.email, 'Collaborator'), '@', 1), 'Collaborator'),
      v_profile.avatar_url,
      v_lock.expires_at;
    return;
  end if;

  -- Check if another collaborator currently holds an active lock
  select * into v_lock
  from public.element_locks el_cur
  where el_cur.element_id = p_element_id
    and el_cur.expires_at > v_now;

  if found then
    select * into v_profile from public.profiles pr where pr.id = v_lock.user_id;
    return query select
      false,
      v_lock.user_id,
      coalesce(nullif(trim(v_profile.full_name), ''), split_part(coalesce(v_profile.email, 'Collaborator'), '@', 1), 'Collaborator'),
      v_profile.avatar_url,
      v_lock.expires_at;
    return;
  end if;

  return query select false, null::uuid, null::text, null::text, null::timestamptz;
end;
$$;

-- 3.3 Release a single lock (strictly restricted to lock owner)
create or replace function public.release_element_lock(
  p_journal_id uuid,
  p_element_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_deleted integer;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  delete from public.element_locks el
  where el.journal_id = p_journal_id
    and el.element_id = p_element_id
    and el.user_id = v_uid;

  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$$;

-- 3.4 Release all locks held by the current user in a journal (on exit/leave)
create or replace function public.release_my_journal_element_locks(
  p_journal_id uuid
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_deleted integer;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  delete from public.element_locks el
  where el.journal_id = p_journal_id
    and el.user_id = v_uid;

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

-- 3.5 Fetch active locks for a journal with lock owner profile metadata
create or replace function public.get_journal_element_locks(
  p_journal_id uuid
)
returns table (
  id uuid,
  journal_id uuid,
  element_id uuid,
  user_id uuid,
  username text,
  avatar_url text,
  locked_at timestamptz,
  expires_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_now timestamptz := clock_timestamp();
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if not private.is_journal_member(p_journal_id) then
    raise exception 'Not authorized to view locks for this journal';
  end if;

  delete from public.element_locks el_exp
  where el_exp.journal_id = p_journal_id
    and el_exp.expires_at <= v_now;

  return query
  select
    el.id,
    el.journal_id,
    el.element_id,
    el.user_id,
    coalesce(nullif(trim(p.full_name), ''), split_part(coalesce(p.email, 'Collaborator'), '@', 1), 'Collaborator') as username,
    p.avatar_url,
    el.locked_at,
    el.expires_at,
    el.updated_at
  from public.element_locks el
  left join public.profiles p on p.id = el.user_id
  where el.journal_id = p_journal_id
    and el.expires_at > v_now;
end;
$$;

-- 3.6 Expired lock cleanup helper (for optional pg_cron)
create or replace function private.cleanup_expired_element_locks()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted integer;
begin
  delete from public.element_locks
  where expires_at <= now();
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function private.cleanup_expired_element_locks() from public, anon, authenticated;

revoke all on function public.acquire_element_lock(uuid, uuid) from public, anon;
revoke all on function public.renew_element_lock(uuid, uuid) from public, anon;
revoke all on function public.release_element_lock(uuid, uuid) from public, anon;
revoke all on function public.release_my_journal_element_locks(uuid) from public, anon;
revoke all on function public.get_journal_element_locks(uuid) from public, anon;

grant execute on function public.acquire_element_lock(uuid, uuid) to authenticated;
grant execute on function public.renew_element_lock(uuid, uuid) to authenticated;
grant execute on function public.release_element_lock(uuid, uuid) to authenticated;
grant execute on function public.release_my_journal_element_locks(uuid) to authenticated;
grant execute on function public.get_journal_element_locks(uuid) to authenticated;

-- ============================================================================
-- 4. Enable Supabase Realtime on public.element_locks
-- ============================================================================
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'element_locks'
    ) then
    alter publication supabase_realtime add table public.element_locks;
  end if;
end;
$$;

-- Optional: schedule cleanup every minute when pg_cron is installed
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule(
      'cleanup-expired-element-locks',
      '* * * * *',
      $cron$select private.cleanup_expired_element_locks();$cron$
    );
  end if;
exception
  when others then null;
end;
$$;
