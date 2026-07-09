create table public.badges (
  id uuid primary key default extensions.gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  icon text,
  points_required integer,
  created_at timestamptz not null default now()
);

create table public.user_badges (
  id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  badge_id uuid not null references public.badges(id) on delete cascade,
  earned_at timestamptz not null default now(),
  unique (user_id, badge_id)
);

create index user_badges_user_idx on public.user_badges (user_id);

create table public.daily_checkins (
  id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  checkin_date date not null default current_date,
  created_at timestamptz not null default now(),
  unique (user_id, checkin_date)
);

-- Append-only ledger — the single source of truth for a user's points.
-- profiles.reward_points is a denormalized running total kept in sync by
-- the trigger below purely so the app can read a balance in one row
-- instead of summing the whole ledger on every profile load.
create table public.reward_points_ledger (
  id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  points integer not null,
  reason text not null check (
    reason in ('price_submission', 'receipt_upload', 'price_verification', 'daily_checkin', 'badge_bonus', 'admin_adjustment')
  ),
  reference_id uuid,
  created_at timestamptz not null default now()
);

create index reward_points_ledger_user_idx on public.reward_points_ledger (user_id, created_at desc);

create or replace function public.apply_reward_points_to_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles
    set reward_points = reward_points + new.points
    where id = new.user_id;
  return new;
end;
$$;

create trigger reward_points_ledger_apply
  after insert on public.reward_points_ledger
  for each row execute function public.apply_reward_points_to_profile();

-- Single entry point for awarding points, callable via RPC from Edge
-- Functions (using the service role) or trusted server-side logic. Not
-- granted to anon/authenticated directly — see grants + RLS below — so a
-- client can never mint its own points by calling this function.
create or replace function public.award_points(
  p_user_id uuid,
  p_points integer,
  p_reason text,
  p_reference_id uuid default null
)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.reward_points_ledger (user_id, points, reason, reference_id)
  values (p_user_id, p_points, p_reason, p_reference_id);
$$;

revoke execute on function public.award_points(uuid, integer, text, uuid) from anon, authenticated;

alter table public.badges enable row level security;
alter table public.user_badges enable row level security;
alter table public.daily_checkins enable row level security;
alter table public.reward_points_ledger enable row level security;

create policy "badges_select_all" on public.badges for select to anon, authenticated using (true);
create policy "badges_admin_write" on public.badges for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Publicly readable (leaderboards / "this user earned X badges" on public
-- profile views); only the award_points-style server path inserts rows.
create policy "user_badges_select_all" on public.user_badges for select to anon, authenticated using (true);

create policy "daily_checkins_select_own" on public.daily_checkins for select
  to authenticated using (user_id = auth.uid());
create policy "daily_checkins_insert_own" on public.daily_checkins for insert
  to authenticated with check (user_id = auth.uid());

create policy "reward_points_ledger_select_own_or_admin" on public.reward_points_ledger for select
  to authenticated using (user_id = auth.uid() or public.is_admin());

-- No INSERT policy for anon/authenticated on reward_points_ledger or
-- user_badges: both are only ever written via award_points()/badge-award
-- Edge Functions running as service_role, which bypasses RLS by design.
-- This is what prevents a user from granting themselves infinite points.
