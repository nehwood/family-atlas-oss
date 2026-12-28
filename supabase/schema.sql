-- Family Atlas Open-Source Self-Hosted Schema (Postgres / Supabase)
-- Strict RLS enabled on all exposed public tables.

create extension if not exists pgcrypto;

create table if not exists public.places (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  slug text not null,
  name text not null,
  country text not null,
  latitude double precision,
  longitude double precision,
  era_notes text,
  created_at timestamptz not null default now()
);
create index if not exists idx_oss_places_owner on public.places(owner_user_id);

create table if not exists public.persons (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  gedcom_id text not null,
  given_name text not null,
  surname text not null,
  sex text not null default 'U' check (sex in ('M', 'F', 'U')),
  is_living boolean not null default false,
  birth_year integer,
  death_year integer,
  birth_place_id uuid references public.places(id) on delete set null,
  primary_branch text not null default 'Core',
  occupation text,
  bio_summary text,
  created_at timestamptz not null default now()
);
create index if not exists idx_oss_persons_owner on public.persons(owner_user_id);

alter table public.places enable row level security;
alter table public.persons enable row level security;

create policy "oss_places_owner_select" on public.places
  for select to authenticated using ((select auth.uid()) = owner_user_id);
create policy "oss_places_owner_insert" on public.places
  for insert to authenticated with check ((select auth.uid()) = owner_user_id);
create policy "oss_places_owner_update" on public.places
  for update to authenticated
  using ((select auth.uid()) = owner_user_id)
  with check ((select auth.uid()) = owner_user_id);

create policy "oss_persons_owner_select" on public.persons
  for select to authenticated using ((select auth.uid()) = owner_user_id);
create policy "oss_persons_owner_insert" on public.persons
  for insert to authenticated with check ((select auth.uid()) = owner_user_id);
create policy "oss_persons_owner_update" on public.persons
  for update to authenticated
  using ((select auth.uid()) = owner_user_id)
  with check ((select auth.uid()) = owner_user_id);
