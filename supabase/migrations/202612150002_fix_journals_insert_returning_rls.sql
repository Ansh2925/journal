-- Fix INSERT ... RETURNING * RLS evaluation on public.journals
-- Postgres evaluates SELECT policies on RETURNING rows before subquery visibility sees the new row.
-- Checking owner_id = (select auth.uid()) directly allows newly inserted owner rows to pass RETURNING *.

drop policy if exists "journals_select_accessible" on public.journals;
create policy "journals_select_accessible"
  on public.journals for select
  to authenticated
  using (
    owner_id = (select auth.uid())
    or private.is_journal_member(id)
  );
