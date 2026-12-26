-- Fix PL/pgSQL OUT variable ambiguity on `on conflict (element_id)` inside acquire_element_lock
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
