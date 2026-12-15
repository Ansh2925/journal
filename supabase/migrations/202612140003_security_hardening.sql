-- Security & Performance Advisor Hardening
-- 1. Cover element_history(user_id) foreign key with an index.
-- 2. Move internal RLS helpers to a non-exposed private schema so they are not callable via /rest/v1/rpc/*.
-- 3. Revoke public/anon execute permissions on trigger functions and collaborator RPC.

create index if not exists idx_element_history_user
  on public.element_history (user_id);

-- Trigger functions never need direct API RPC invocation
revoke all on function public.handle_new_auth_user() from public, anon, authenticated;
revoke all on function public.handle_new_journal() from public, anon, authenticated;

-- Restrict collaborator invite RPC to signed-in users only
revoke all on function public.share_journal_by_email(uuid, text, text, boolean, boolean) from public, anon;
grant execute on function public.share_journal_by_email(uuid, text, text, boolean, boolean) to authenticated;

-- Non-exposed schema for internal RLS authorization helpers
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.is_journal_owner(target_journal_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (select auth.uid()) is not null
  and exists (
    select 1
    from public.journals j
    where j.id = target_journal_id
      and j.owner_id = (select auth.uid())
  );
$$;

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
      and jm.role in ('owner', 'editor')
      and coalesce(js.allow_collaboration, true) = true
  );
$$;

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
      on jm.journal_id = j.id and jm.user_id = (select auth.uid())
    left join public.journal_settings js
      on js.journal_id = j.id
    where p.id = target_page_id
      and (
        j.owner_id = (select auth.uid())
        or (
          jm.role = 'editor'
          and coalesce(js.allow_collaboration, true) = true
          and (
            element_owner_id = (select auth.uid())
            or jm.can_edit_others = true
            or coalesce(js.can_edit_others, false) = true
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
      on jm.journal_id = j.id and jm.user_id = (select auth.uid())
    left join public.journal_settings js
      on js.journal_id = j.id
    where p.id = target_page_id
      and (
        j.owner_id = (select auth.uid())
        or (
          jm.role = 'editor'
          and coalesce(js.allow_collaboration, true) = true
          and (
            element_owner_id = (select auth.uid())
            or jm.can_delete_others = true
            or coalesce(js.can_delete_others, false) = true
          )
        )
      )
  );
$$;

grant execute on function private.is_journal_owner(uuid) to authenticated;
grant execute on function private.is_journal_member(uuid) to authenticated;
grant execute on function private.can_edit_journal_content(uuid) to authenticated;
grant execute on function private.can_modify_element_row(uuid, uuid) to authenticated;
grant execute on function private.can_delete_element_row(uuid, uuid) to authenticated;

-- Update share_journal_by_email to use private.is_journal_owner
create or replace function public.share_journal_by_email(
  target_journal_id uuid,
  target_email text,
  target_role text default 'viewer',
  edit_others boolean default false,
  delete_others boolean default false
)
returns table (
  user_id uuid,
  full_name text,
  email text,
  avatar_url text,
  role text,
  joined_at timestamptz
)
language plpgsql
security definer
set search_path = public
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

  select *
  into target_profile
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
    journal_id,
    user_id,
    role,
    can_edit_others,
    can_delete_others
  )
  values (
    target_journal_id,
    target_profile.id,
    resolved_role,
    coalesce(edit_others, false),
    coalesce(delete_others, false)
  )
  on conflict (journal_id, user_id) do update set
    role = excluded.role,
    can_edit_others = excluded.can_edit_others,
    can_delete_others = excluded.can_delete_others
  returning * into membership;

  update public.journals
  set visibility = 'shared'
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

-- Point RLS policies to private.* helpers and drop legacy public helper wrappers
drop policy if exists "journals_select_accessible" on public.journals;
create policy "journals_select_accessible"
  on public.journals for select
  to authenticated
  using (private.is_journal_member(id));

drop policy if exists "journal_members_select_accessible" on public.journal_members;
create policy "journal_members_select_accessible"
  on public.journal_members for select
  to authenticated
  using (private.is_journal_member(journal_id));

drop policy if exists "journal_members_manage_owner" on public.journal_members;
create policy "journal_members_manage_owner"
  on public.journal_members for insert
  to authenticated
  with check (private.is_journal_owner(journal_id));

drop policy if exists "journal_members_update_owner" on public.journal_members;
create policy "journal_members_update_owner"
  on public.journal_members for update
  to authenticated
  using (private.is_journal_owner(journal_id))
  with check (private.is_journal_owner(journal_id));

drop policy if exists "journal_members_delete_owner_or_self_leave" on public.journal_members;
create policy "journal_members_delete_owner_or_self_leave"
  on public.journal_members for delete
  to authenticated
  using (
    private.is_journal_owner(journal_id)
    or (user_id = (select auth.uid()) and role <> 'owner')
  );

drop policy if exists "journal_settings_select_member" on public.journal_settings;
create policy "journal_settings_select_member"
  on public.journal_settings for select
  to authenticated
  using (private.is_journal_member(journal_id));

drop policy if exists "journal_settings_insert_owner" on public.journal_settings;
create policy "journal_settings_insert_owner"
  on public.journal_settings for insert
  to authenticated
  with check (private.is_journal_owner(journal_id));

drop policy if exists "journal_settings_update_owner" on public.journal_settings;
create policy "journal_settings_update_owner"
  on public.journal_settings for update
  to authenticated
  using (private.is_journal_owner(journal_id))
  with check (private.is_journal_owner(journal_id));

drop policy if exists "pages_select_member" on public.pages;
create policy "pages_select_member"
  on public.pages for select
  to authenticated
  using (private.is_journal_member(journal_id));

drop policy if exists "pages_insert_editor" on public.pages;
create policy "pages_insert_editor"
  on public.pages for insert
  to authenticated
  with check (private.can_edit_journal_content(journal_id));

drop policy if exists "pages_update_editor" on public.pages;
create policy "pages_update_editor"
  on public.pages for update
  to authenticated
  using (private.can_edit_journal_content(journal_id))
  with check (private.can_edit_journal_content(journal_id));

drop policy if exists "pages_delete_owner_only" on public.pages;
create policy "pages_delete_owner_only"
  on public.pages for delete
  to authenticated
  using (private.is_journal_owner(journal_id));

drop policy if exists "elements_select_member" on public.elements;
create policy "elements_select_member"
  on public.elements for select
  to authenticated
  using (
    exists (
      select 1
      from public.pages p
      where p.id = page_id
        and private.is_journal_member(p.journal_id)
    )
  );

drop policy if exists "elements_insert_editor" on public.elements;
create policy "elements_insert_editor"
  on public.elements for insert
  to authenticated
  with check (
    (user_id is null or user_id = (select auth.uid()))
    and exists (
      select 1
      from public.pages p
      where p.id = page_id
        and private.can_edit_journal_content(p.journal_id)
    )
  );

drop policy if exists "elements_update_authorized" on public.elements;
create policy "elements_update_authorized"
  on public.elements for update
  to authenticated
  using (private.can_modify_element_row(page_id, user_id))
  with check (private.can_modify_element_row(page_id, user_id));

drop policy if exists "elements_delete_authorized" on public.elements;
create policy "elements_delete_authorized"
  on public.elements for delete
  to authenticated
  using (private.can_delete_element_row(page_id, user_id));

drop policy if exists "element_history_select_member" on public.element_history;
create policy "element_history_select_member"
  on public.element_history for select
  to authenticated
  using (
    exists (
      select 1
      from public.elements e
      join public.pages p on p.id = e.page_id
      where e.id = element_id
        and private.is_journal_member(p.journal_id)
    )
  );

drop policy if exists "element_history_insert_editor" on public.element_history;
create policy "element_history_insert_editor"
  on public.element_history for insert
  to authenticated
  with check (
    (user_id is null or user_id = (select auth.uid()))
    and exists (
      select 1
      from public.elements e
      join public.pages p on p.id = e.page_id
      where e.id = element_id
        and private.can_edit_journal_content(p.journal_id)
    )
  );

drop policy if exists "covers_select_member" on storage.objects;
create policy "covers_select_member"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'journal-covers'
    and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and private.is_journal_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "covers_insert_owner" on storage.objects;
create policy "covers_insert_owner"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'journal-covers'
    and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and private.is_journal_owner(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "covers_update_owner" on storage.objects;
create policy "covers_update_owner"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'journal-covers'
    and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and private.is_journal_owner(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "covers_delete_owner" on storage.objects;
create policy "covers_delete_owner"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'journal-covers'
    and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and private.is_journal_owner(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "journal_images_select_member" on storage.objects;
create policy "journal_images_select_member"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'journal-images'
    and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and private.is_journal_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "journal_images_insert_editor" on storage.objects;
create policy "journal_images_insert_editor"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'journal-images'
    and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and private.can_edit_journal_content(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "journal_images_update_editor" on storage.objects;
create policy "journal_images_update_editor"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'journal-images'
    and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and private.can_edit_journal_content(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "journal_images_delete_editor" on storage.objects;
create policy "journal_images_delete_editor"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'journal-images'
    and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and private.can_edit_journal_content(((storage.foldername(name))[1])::uuid)
  );

drop function if exists public.can_delete_element_row(uuid, uuid);
drop function if exists public.can_modify_element_row(uuid, uuid);
drop function if exists public.can_edit_journal_content(uuid);
drop function if exists public.is_journal_member(uuid);
drop function if exists public.is_journal_owner(uuid);
