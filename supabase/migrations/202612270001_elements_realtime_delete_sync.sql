-- Enable full row payloads on WAL DELETE events for public.elements so
-- Supabase Realtime filters (`page_id=eq.<uuid>`) receive all DELETE events.
alter table public.elements replica identity full;

-- Ensure public.pages.updated_at advances whenever elements are inserted, updated, or deleted
-- (so cached page timestamps reflect deletions as well as additions/edits).
create or replace function private.touch_page_updated_at_from_element()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_page_id uuid;
begin
  v_page_id := coalesce(new.page_id, old.page_id);
  if v_page_id is not null then
    update public.pages
    set updated_at = now()
    where id = v_page_id;
  end if;
  return coalesce(new, old);
end;
$$;

revoke all on function private.touch_page_updated_at_from_element() from public, anon, authenticated;

drop trigger if exists trg_elements_touch_page_updated_at on public.elements;
create trigger trg_elements_touch_page_updated_at
  after insert or update or delete on public.elements
  for each row execute function private.touch_page_updated_at_from_element();
