-- Run once in the Supabase SQL Editor. Only a revision number is broadcast.
-- No progress rows, answers, notes or email addresses are broadcast.
begin;

do $$
begin
  if not exists (
    select 1 from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'csca_progress'
      and c.relrowsecurity and c.relforcerowsecurity
  ) or pg_catalog.has_table_privilege('anon', 'public.csca_progress', 'SELECT')
  then
    raise exception 'Progress RLS or anonymous permissions need review';
  end if;

  -- Permissive policies are combined with OR. Stop if another read policy exists.
  if exists (
    select 1 from pg_catalog.pg_policies
    where schemaname = 'realtime' and tablename = 'messages'
      and cmd in ('SELECT', 'ALL')
  ) then
    raise exception 'Existing Realtime read policies need review';
  end if;
end;
$$;

create schema csca_sync_private;
revoke all on schema csca_sync_private from public, anon, authenticated;

create policy "csca receive own progress notification"
on realtime.messages for select to authenticated
using (
  extension = 'broadcast'
  and (select auth.uid()) is not null
  and (select realtime.topic()) = 'csca-progress:' || (select auth.uid())::text
);

create function csca_sync_private.notify_progress()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform realtime.send(
    pg_catalog.jsonb_build_object('revision', new.revision),
    'progress_changed',
    'csca-progress:' || new.user_id::text,
    true
  );
  return new;
exception when others then
  -- A notification failure must never prevent saving progress.
  raise warning 'CSCA progress notification failed';
  return new;
end;
$$;
revoke all on function csca_sync_private.notify_progress() from public, anon, authenticated;

create trigger csca_progress_notify
after insert or update on public.csca_progress
for each row execute function csca_sync_private.notify_progress();

commit;
