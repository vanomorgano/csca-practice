-- Run once in Supabase SQL Editor. No public or anonymous table access.
begin;

create table public.csca_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null check (revision > 0),
  data jsonb not null check (
    jsonb_typeof(data) = 'object'
    and data ? 'format' and data->>'format' = '1'
    and data ? 'values' and jsonb_typeof(data->'values') = 'object'
    and octet_length(data::text) < 4000000
  ),
  updated_at timestamptz not null default now()
);

alter table public.csca_progress enable row level security;
alter table public.csca_progress force row level security;
revoke all on public.csca_progress from public, anon, authenticated;
grant select on public.csca_progress to authenticated;
grant insert (user_id, revision, data) on public.csca_progress to authenticated;
grant update (revision, data) on public.csca_progress to authenticated;

create policy "read own progress" on public.csca_progress for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "insert own progress" on public.csca_progress for insert to authenticated
  with check ((select auth.uid()) = user_id and revision = 1);
create policy "update own progress" on public.csca_progress for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create function public.csca_touch_progress() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.revision <> old.revision + 1 then
    raise exception 'Revision must increase by one';
  end if;
  new.updated_at = now();
  return new;
end;
$$;
revoke all on function public.csca_touch_progress() from public, anon, authenticated;
create trigger csca_progress_updated before update on public.csca_progress
for each row execute function public.csca_touch_progress();

commit;
