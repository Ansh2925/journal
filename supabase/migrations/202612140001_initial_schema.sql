-- Digital Journal (Everpage) PostgreSQL Schema Migration
-- Generates all core tables, triggers, constraints, and indexes.

create extension if not exists pgcrypto;

-- Shared updated_at timestamp trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. User profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_email on public.profiles (lower(email));

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Automatically provision a profile whenever a user signs up via Supabase Auth
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, avatar_url)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      split_part(coalesce(new.email, 'user@journal.local'), '@', 1)
    ),
    coalesce(new.email, ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'avatar_url', '')), '')
  )
  on conflict (id) do update set
    full_name = case
      when length(trim(excluded.full_name)) > 0 then excluded.full_name
      else public.profiles.full_name
    end,
    email = case
      when length(trim(excluded.email)) > 0 then excluded.email
      else public.profiles.email
    end,
    avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- 2. Journals
create table if not exists public.journals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  description text,
  cover_url text,
  visibility text not null default 'private' check (visibility in ('private', 'shared')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_journals_owner on public.journals (owner_id, updated_at desc);

drop trigger if exists trg_journals_updated_at on public.journals;
create trigger trg_journals_updated_at
  before update on public.journals
  for each row execute function public.set_updated_at();

-- 3. Journal members (owner / editor / viewer)
create table if not exists public.journal_members (
  id uuid primary key default gen_random_uuid(),
  journal_id uuid not null references public.journals(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'viewer' check (role in ('owner', 'editor', 'viewer')),
  can_edit_others boolean not null default false,
  can_delete_others boolean not null default false,
  joined_at timestamptz not null default now(),
  unique (journal_id, user_id)
);

create index if not exists idx_journal_members_journal on public.journal_members (journal_id);
create index if not exists idx_journal_members_user on public.journal_members (user_id);

-- 4. Journal collaboration settings
create table if not exists public.journal_settings (
  id uuid primary key default gen_random_uuid(),
  journal_id uuid not null unique references public.journals(id) on delete cascade,
  allow_collaboration boolean not null default false,
  can_edit_others boolean not null default false,
  can_delete_others boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_journal_settings_updated_at on public.journal_settings;
create trigger trg_journal_settings_updated_at
  before update on public.journal_settings
  for each row execute function public.set_updated_at();

-- Automatically seed default settings and owner membership when creating a journal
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

  insert into public.journal_members (journal_id, user_id, role, can_edit_others, can_delete_others)
  values (new.id, new.owner_id, 'owner', true, true)
  on conflict (journal_id, user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists trg_journal_created on public.journals;
create trigger trg_journal_created
  after insert on public.journals
  for each row execute function public.handle_new_journal();

-- 5. Journal pages
create table if not exists public.pages (
  id uuid primary key default gen_random_uuid(),
  journal_id uuid not null references public.journals(id) on delete cascade,
  title text not null default 'Untitled Page',
  page_order integer not null default 0,
  background jsonb not null default '{}'::jsonb,
  page_type text not null default 'freeform',
  entry_date text,
  dimensions jsonb not null default '{"width":1080,"height":1520}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_pages_journal_order on public.pages (journal_id, page_order asc, created_at asc);

drop trigger if exists trg_pages_updated_at on public.pages;
create trigger trg_pages_updated_at
  before update on public.pages
  for each row execute function public.set_updated_at();

-- 6. Freeform canvas elements
create table if not exists public.elements (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.pages(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  type text not null check (type in ('text', 'image', 'sticker', 'drawing', 'sticky_note', 'decorative')),
  content jsonb not null default '{}'::jsonb,
  position_x double precision not null,
  position_y double precision not null,
  width double precision not null check (width > 0),
  height double precision not null check (height > 0),
  rotation double precision not null default 0,
  z_index integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_elements_page_z on public.elements (page_id, z_index asc);
create index if not exists idx_elements_user on public.elements (user_id);

drop trigger if exists trg_elements_updated_at on public.elements;
create trigger trg_elements_updated_at
  before update on public.elements
  for each row execute function public.set_updated_at();

-- 7. Element edit history (supports audit trail / multi-user undo snapshots)
create table if not exists public.element_history (
  id uuid primary key default gen_random_uuid(),
  element_id uuid not null references public.elements(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  previous_data jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_element_history_element on public.element_history (element_id, created_at desc);
