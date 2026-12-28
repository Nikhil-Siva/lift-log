-- One row per thing a user owns (program, session, custom exercise, body log, settings).
-- The primary key starts with user_id, so each person's rows sit together and every query touches only their slice.
create table public.records (
  user_id       uuid        not null references auth.users (id) on delete cascade,
  kind          text        not null check (kind in ('program','session','exercise','body','settings')),
  id            text        not null check (char_length(id) between 1 and 64),
  data          jsonb       check (pg_column_size(data) < 200000),
  updated_at_ms bigint      not null,
  deleted       boolean     not null default false,
  synced_at     timestamptz not null default clock_timestamp(),
  primary key (user_id, kind, id),
  check (deleted or data is not null)
);
create index records_pull on public.records (user_id, synced_at, (kind || ':' || id));

-- Privacy: people can only ever see and change their own rows. Signed-out visitors get nothing.
alter table public.records enable row level security;
alter table public.records force row level security;
create policy "own rows: read"   on public.records for select to authenticated using ((select auth.uid()) = user_id);
create policy "own rows: insert" on public.records for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own rows: update" on public.records for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.records from anon, authenticated;
grant select, insert, update on public.records to authenticated;

-- Changes since a point in time, in a stable order, so a device can page through them.
create function public.pull_records(p_since timestamptz, p_after text default '', p_limit int default 500)
returns table (kind text, id text, data jsonb, updated_at_ms bigint, deleted boolean, synced_at timestamptz)
language sql stable security invoker set search_path = '' as $$
  select r.kind, r.id, r.data, r.updated_at_ms, r.deleted, r.synced_at
  from public.records r
  where r.user_id = (select auth.uid()) and (r.synced_at, r.kind || ':' || r.id) > (p_since, p_after)
  order by r.synced_at, r.kind || ':' || r.id
  limit least(greatest(p_limit, 1), 1000);
$$;

-- Saves a batch. An older edit never overwrites a newer one, whichever device arrives last.
create function public.push_records(p_records jsonb) returns int
language plpgsql security invoker set search_path = '' as $$
declare n int; cap bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint + 300000; -- a device clock can't claim the future
begin
  if auth.uid() is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  if jsonb_typeof(p_records) <> 'array' or jsonb_array_length(p_records) > 200 then raise exception 'Send 1 to 200 records'; end if;
  insert into public.records as t (user_id, kind, id, data, updated_at_ms, deleted)
  select auth.uid(), x.kind, x.id, case when x.deleted then null else x.data end, least(x.updated_at_ms, cap), coalesce(x.deleted, false)
  from jsonb_to_recordset(p_records) as x(kind text, id text, data jsonb, updated_at_ms bigint, deleted boolean)
  order by x.kind, x.id
  on conflict (user_id, kind, id) do update
    set data = excluded.data, updated_at_ms = excluded.updated_at_ms, deleted = excluded.deleted, synced_at = clock_timestamp()
    where excluded.updated_at_ms > t.updated_at_ms;
  get diagnostics n = row_count; return n;
end $$;

-- Lets people erase their account and, through the cascade, all of their data.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.pull_records(timestamptz, text, int), public.push_records(jsonb), public.delete_my_account() from public, anon;
grant execute on function public.pull_records(timestamptz, text, int), public.push_records(jsonb), public.delete_my_account() to authenticated;
