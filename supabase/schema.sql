-- Trip Planner schema
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- It is safe to run again (everything is idempotent).

-- One row per trip. The whole trip document lives in `data` as JSONB.
-- Reason: a trip is a single small document that is read and written as a
-- whole by one person at a time, so a document store avoids a dozen tables,
-- a dozen round trips and a migration every time the shape of a poll changes.
create table if not exists public.trips (
  id          text primary key check (id ~ '^[a-z0-9]{4,32}$'),
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.trips is
  'One row per trip. `data` holds the full TripDoc JSON document.';

-- Newest-first listing (used by the homepage for trips opened on this device).
create index if not exists trips_updated_at_idx on public.trips (updated_at desc);

-- Keep updated_at honest even if a client forgets to send it.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trips_touch_updated_at on public.trips;
create trigger trips_touch_updated_at
  before update on public.trips
  for each row execute function public.touch_updated_at();

-- Row Level Security.
--
-- The product has no logins by design: whoever holds a trip link is trusted.
-- So the policies below deliberately allow anyone holding the public
-- (publishable) key to read, create and update trips. The trip id acts as a
-- capability: you cannot guess an 8-character id, and links are shared inside
-- a friend group. See DECISIONS.md for the trade-off.
alter table public.trips enable row level security;

drop policy if exists "trips: anyone can read" on public.trips;
create policy "trips: anyone can read"
  on public.trips for select
  to anon, authenticated
  using (true);

drop policy if exists "trips: anyone can create" on public.trips;
create policy "trips: anyone can create"
  on public.trips for insert
  to anon, authenticated
  with check (true);

drop policy if exists "trips: anyone can update" on public.trips;
create policy "trips: anyone can update"
  on public.trips for update
  to anon, authenticated
  using (true)
  with check (true);

-- No DELETE policy on purpose: a trip cannot be wiped from the browser, only
-- from the Supabase dashboard. Cheap insurance against a mis-tap.

-- Tables are no longer auto-exposed to the Data API (Supabase changelog
-- 2026-04-28). Grant explicitly so `anon` can reach the table at all.
grant select, insert, update on public.trips to anon, authenticated;
