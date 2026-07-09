-- profiles: 1:1 extension of auth.users. auth.users is managed by Supabase
-- Auth and shouldn't be queried directly from the app (it's not exposed to
-- PostgREST); profiles is the public-facing user record everything else
-- (favorites, prices, reports...) references.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  full_name text,
  avatar_url text,
  city text,
  role text not null default 'user' check (role in ('user', 'moderator', 'admin')),
  reward_points integer not null default 0,
  is_banned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint username_length check (username is null or char_length(username) between 3 and 24)
);

comment on table public.profiles is
  'Public user profile, 1:1 with auth.users. reward_points is a denormalized cache kept in sync by a trigger on reward_points_ledger (see rewards migration) — never written to directly by clients.';

create index profiles_username_idx on public.profiles (username);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Auto-create a profile row the moment someone signs up via Supabase Auth.
-- SECURITY DEFINER so it can insert into public.profiles regardless of the
-- new user's own RLS permissions (they don't have a profile row yet, so
-- they couldn't otherwise satisfy an INSERT policy on themselves).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;

-- Profiles are readable by any authenticated user (needed for leaderboards,
-- "reported by" attribution, badge displays). Not readable by anon — no
-- reason to expose usernames/points to unauthenticated traffic.
create policy "profiles_select_authenticated"
  on public.profiles for select
  to authenticated
  using (true);

-- Users can only edit their own profile, and cannot self-promote role or
-- unban themselves (those columns are admin-only, enforced by only
-- exposing a limited set of columns through app-layer update calls plus
-- the check below preventing role/ban escalation via direct table writes).
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = (select role from public.profiles where id = auth.uid())
    and is_banned = (select is_banned from public.profiles where id = auth.uid())
  );

create policy "profiles_admin_update_any"
  on public.profiles for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- No INSERT/DELETE policy for authenticated/anon: profile rows are only
-- ever created by the handle_new_user trigger (SECURITY DEFINER, bypasses
-- RLS) and deleted via auth.users cascade.
