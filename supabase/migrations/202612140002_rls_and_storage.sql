-- Row Level Security (RLS), Realtime Publication & Private Storage Buckets

-- =========================================================================
-- 1. Security Definer Authorization Helpers (avoids recursive RLS evaluation)
-- =========================================================================

create or replace function public.is_journal_owner(target_journal_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.journals j
    where j.id = target_journal_id
      and j.owner_id = auth.uid()
  );
$$;

create or replace function public.is_journal_member(target_journal_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.journals j
    where j.id = target_journal_id
      and j.owner_id = auth.uid()
  )
  or exists (
    select 1
    from public.journal_members jm
    where jm.journal_id = target_journal_id
      and jm.user_id = auth.uid()
  );
$$;

create or replace function public.can_edit_journal_content(target_journal_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_journal_owner(target_journal_id)
  or exists (
    select 1
    from public.journal_members jm
    left join public.journal_settings js on js.journal_id = jm.journal_id
    where jm.journal_id = target_journal_id
      and jm.user_id = auth.uid()
      and jm.role in ('owner', 'editor')
      and coalesce(js.allow_collaboration, true) = true
  );
$$;

create or replace function public.can_modify_element_row(target_page_id uuid, element_owner_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.pages p
    join public.journals j on j.id = p.journal_id
    left join public.journal_members jm
      on jm.journal_id = j.id and jm.user_id = auth.uid()
    left join public.journal_settings js
      on js.journal_id = j.id
    where p.id = target_page_id
      and (
        j.owner_id = auth.uid()
        or (
          jm.role = 'editor'
          and coalesce(js.allow_collaboration, true) = true
          and (
            element_owner_id = auth.uid()
            or jm.can_edit_others = true
            or coalesce(js.can_edit_others, false) = true
          )
        )
      )
  );
$$;

create or replace function public.can_delete_element_row(target_page_id uuid, element_owner_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.pages p
    join public.journals j on j.id = p.journal_id
    left join public.journal_members jm
      on jm.journal_id = j.id and jm.user_id = auth.uid()
    left join public.journal_settings js
      on js.journal_id = j.id
    where p.id = target_page_id
      and (
        j.owner_id = auth.uid()
        or (
          jm.role = 'editor'
          and coalesce(js.allow_collaboration, true) = true
          and (
            element_owner_id = auth.uid()
            or jm.can_delete_others = true
            or coalesce(js.can_delete_others, false) = true
          )
        )
      )
  );
$$;

-- =========================================================================
-- 2. Enable RLS on Every Application Table
-- =========================================================================

alter table public.profiles enable row level security;
alter table public.journals enable row level security;
alter table public.journal_members enable row level security;
alter table public.journal_settings enable row level security;
alter table public.pages enable row level security;
alter table public.elements enable row level security;
alter table public.element_history enable row level security;

-- PROFILES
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
        and jm2.user_id = public.profiles.id
    )
  );

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (id = (select auth.uid()));

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- JOURNALS
drop policy if exists "journals_select_accessible" on public.journals;
create policy "journals_select_accessible"
  on public.journals for select
  to authenticated
  using (public.is_journal_member(id));

drop policy if exists "journals_insert_owner" on public.journals;
create policy "journals_insert_owner"
  on public.journals for insert
  to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists "journals_update_owner" on public.journals;
create policy "journals_update_owner"
  on public.journals for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "journals_delete_owner" on public.journals;
create policy "journals_delete_owner"
  on public.journals for delete
  to authenticated
  using (owner_id = (select auth.uid()));

-- JOURNAL_MEMBERS
drop policy if exists "journal_members_select_accessible" on public.journal_members;
create policy "journal_members_select_accessible"
  on public.journal_members for select
  to authenticated
  using (public.is_journal_member(journal_id));

drop policy if exists "journal_members_manage_owner" on public.journal_members;
create policy "journal_members_manage_owner"
  on public.journal_members for insert
  to authenticated
  with check (public.is_journal_owner(journal_id));

drop policy if exists "journal_members_update_owner" on public.journal_members;
create policy "journal_members_update_owner"
  on public.journal_members for update
  to authenticated
  using (public.is_journal_owner(journal_id))
  with check (public.is_journal_owner(journal_id));

drop policy if exists "journal_members_delete_owner_or_self_leave" on public.journal_members;
create policy "journal_members_delete_owner_or_self_leave"
  on public.journal_members for delete
  to authenticated
  using (
    public.is_journal_owner(journal_id)
    or (user_id = (select auth.uid()) and role <> 'owner')
  );

-- JOURNAL_SETTINGS
drop policy if exists "journal_settings_select_member" on public.journal_settings;
create policy "journal_settings_select_member"
  on public.journal_settings for select
  to authenticated
  using (public.is_journal_member(journal_id));

drop policy if exists "journal_settings_insert_owner" on public.journal_settings;
create policy "journal_settings_insert_owner"
  on public.journal_settings for insert
  to authenticated
  with check (public.is_journal_owner(journal_id));

drop policy if exists "journal_settings_update_owner" on public.journal_settings;
create policy "journal_settings_update_owner"
  on public.journal_settings for update
  to authenticated
  using (public.is_journal_owner(journal_id))
  with check (public.is_journal_owner(journal_id));

-- PAGES
drop policy if exists "pages_select_member" on public.pages;
create policy "pages_select_member"
  on public.pages for select
  to authenticated
  using (public.is_journal_member(journal_id));

drop policy if exists "pages_insert_editor" on public.pages;
create policy "pages_insert_editor"
  on public.pages for insert
  to authenticated
  with check (public.can_edit_journal_content(journal_id));

drop policy if exists "pages_update_editor" on public.pages;
create policy "pages_update_editor"
  on public.pages for update
  to authenticated
  using (public.can_edit_journal_content(journal_id))
  with check (public.can_edit_journal_content(journal_id));

drop policy if exists "pages_delete_owner_only" on public.pages;
create policy "pages_delete_owner_only"
  on public.pages for delete
  to authenticated
  using (public.is_journal_owner(journal_id));

-- ELEMENTS
drop policy if exists "elements_select_member" on public.elements;
create policy "elements_select_member"
  on public.elements for select
  to authenticated
  using (
    exists (
      select 1
      from public.pages p
      where p.id = page_id
        and public.is_journal_member(p.journal_id)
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
        and public.can_edit_journal_content(p.journal_id)
    )
  );

drop policy if exists "elements_update_authorized" on public.elements;
create policy "elements_update_authorized"
  on public.elements for update
  to authenticated
  using (public.can_modify_element_row(page_id, user_id))
  with check (public.can_modify_element_row(page_id, user_id));

drop policy if exists "elements_delete_authorized" on public.elements;
create policy "elements_delete_authorized"
  on public.elements for delete
  to authenticated
  using (public.can_delete_element_row(page_id, user_id));

-- ELEMENT_HISTORY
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
        and public.is_journal_member(p.journal_id)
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
        and public.can_edit_journal_content(p.journal_id)
    )
  );

-- Secure collaborator invitation RPC (prevents unrestricted global profile enumeration)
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

  if not public.is_journal_owner(target_journal_id) then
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

-- =========================================================================
-- 3. Enable Supabase Realtime Publication
-- =========================================================================

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.journals;
    alter publication supabase_realtime add table public.journal_members;
    alter publication supabase_realtime add table public.pages;
    alter publication supabase_realtime add table public.elements;
  end if;
exception
  when duplicate_object then null;
end;
$$;

-- =========================================================================
-- 4. Private Storage Buckets & RLS Policies
-- =========================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('journal-covers', 'journal-covers', false, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('journal-images', 'journal-images', false, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('user-avatars', 'user-avatars', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- user-avatars: objects stored as `<auth_user_id>/<filename>`
drop policy if exists "avatars_select_authenticated" on storage.objects;
create policy "avatars_select_authenticated"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'user-avatars'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (
        select 1
        from public.journal_members jm1
        join public.journal_members jm2 on jm1.journal_id = jm2.journal_id
        where jm1.user_id = (select auth.uid())
          and jm2.user_id::text = (storage.foldername(name))[1]
      )
    )
  );

drop policy if exists "avatars_insert_own" on storage.objects;
create policy "avatars_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'user-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "avatars_update_own" on storage.objects;
create policy "avatars_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'user-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "avatars_delete_own" on storage.objects;
create policy "avatars_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'user-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- journal-covers: objects stored as `<journal_id>/<filename>`
drop policy if exists "covers_select_member" on storage.objects;
create policy "covers_select_member"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'journal-covers'
    and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.is_journal_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "covers_insert_owner" on storage.objects;
create policy "covers_insert_owner"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'journal-covers'
    and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.is_journal_owner(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "covers_update_owner" on storage.objects;
create policy "covers_update_owner"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'journal-covers'
    and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.is_journal_owner(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "covers_delete_owner" on storage.objects;
create policy "covers_delete_owner"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'journal-covers'
    and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.is_journal_owner(((storage.foldername(name))[1])::uuid)
  );

-- journal-images: objects stored as `<journal_id>/<filename>`
drop policy if exists "journal_images_select_member" on storage.objects;
create policy "journal_images_select_member"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'journal-images'
    and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.is_journal_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "journal_images_insert_editor" on storage.objects;
create policy "journal_images_insert_editor"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'journal-images'
    and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.can_edit_journal_content(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "journal_images_update_editor" on storage.objects;
create policy "journal_images_update_editor"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'journal-images'
    and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.can_edit_journal_content(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "journal_images_delete_editor" on storage.objects;
create policy "journal_images_delete_editor"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'journal-images'
    and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.can_edit_journal_content(((storage.foldername(name))[1])::uuid)
  );
