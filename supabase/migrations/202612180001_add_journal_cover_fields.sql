-- Add predefined cover identifier and cover type fields to public.journals
alter table public.journals
  add column if not exists cover_id text,
  add column if not exists cover_type text not null default 'palette';

alter table public.journals
  drop constraint if exists journals_cover_type_check;

alter table public.journals
  add constraint journals_cover_type_check
  check (cover_type in ('palette', 'preset', 'custom'));

comment on column public.journals.cover_id is 'Stable identifier mapping to a bundled predefined cover asset.';
comment on column public.journals.cover_type is 'Cover rendering source: palette, preset, or custom.';
