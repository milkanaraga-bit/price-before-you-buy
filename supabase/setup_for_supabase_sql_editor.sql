-- ============================================================
-- Price Before You Buy — one-time database setup
-- ============================================================
-- What this does: creates every table, security rule, and search
-- feature the app needs, plus a few sample products (Lucky Me!
-- Pancit Canton, etc.) with real-looking prices so the app has
-- something to show you right away.
--
-- How to run it: Supabase dashboard -> your project -> SQL Editor
-- -> New query -> paste this entire file -> click Run. Takes a
-- few seconds. Safe to run once on a brand-new project.
-- ============================================================

-- Extensions used across the schema:
--   pgcrypto  -> extensions.gen_random_uuid() for all primary keys
--   postgis   -> geography(Point) column + GIST index for "nearby branches"
--   pg_trgm   -> trigram index to support fast ILIKE / fuzzy product search
--
-- Supabase-hosted projects already have an `extensions` schema; this
-- create is here so migrations also run cleanly against a bare local
-- Postgres (e.g. `supabase start` / CI) that doesn't have it yet.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists postgis with schema extensions;
create extension if not exists pg_trgm with schema extensions;
-- Shared trigger helper: keeps `updated_at` accurate on every UPDATE without
-- repeating the same trigger body on every table.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

comment on function public.set_updated_at() is
  'Generic BEFORE UPDATE trigger: stamps updated_at = now() on every row change.';

-- Returns true if the calling JWT belongs to a profile with role = 'admin'.
-- Centralizing this avoids repeating the same subquery in every admin-only
-- RLS policy, and makes it a single place to change if the role model grows
-- (e.g. adding 'moderator') later.
-- LANGUAGE plpgsql (not sql): a LANGUAGE SQL function body is parsed
-- against the catalog at CREATE FUNCTION time, which would fail here since
-- public.profiles doesn't exist until a later migration. plpgsql defers
-- name resolution to first call, so this can be defined before its
-- dependency and still work once profiles exists.
create or replace function public.is_admin()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
end;
$$;

comment on function public.is_admin() is
  'True if auth.uid() is a profile with role = admin. Used in RLS policies for admin-only writes.';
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
create table public.categories (
  id uuid primary key default extensions.gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  icon text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

comment on table public.categories is
  'Product categories (Noodles, Canned Goods, Dairy, ...). Small, admin-managed lookup table.';

create table public.products (
  id uuid primary key default extensions.gen_random_uuid(),
  name text not null,
  brand text,
  category_id uuid references public.categories(id) on delete set null,
  description text,
  image_url text,
  unit_size text,               -- human label, e.g. "80g", "1L", "6-pack"
  unit_value numeric(10, 3),    -- e.g. 80, 1, 6 — enables per-unit price math later
  unit_measure text,            -- e.g. "g", "ml", "pc"
  status text not null default 'active' check (status in ('active', 'pending', 'rejected')),
  created_by uuid references public.profiles(id) on delete set null,
  search_vector tsvector generated always as (
    setweight(to_tsvector('simple', coalesce(name, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(brand, '')), 'B')
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.products is
  'Canonical product catalog. Community can add new products (status=pending until an admin approves); status=active products are the only ones surfaced in search/scan results.';
comment on column public.products.status is
  'active = visible to everyone. pending = awaiting admin approval, visible only to its creator + admins. rejected = hidden, kept for audit.';

create index products_category_idx on public.products (category_id);
create index products_status_idx on public.products (status);
create index products_search_vector_idx on public.products using gin (search_vector);
create index products_name_trgm_idx on public.products using gin (name extensions.gin_trgm_ops);

create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

create table public.barcodes (
  id uuid primary key default extensions.gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  code text not null unique,
  symbology text not null default 'ean13' check (symbology in ('ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'qr')),
  created_at timestamptz not null default now()
);

comment on table public.barcodes is
  'A product can have multiple barcodes (different pack sizes/regional SKUs all mapping to one catalog product). Scanning looks up this table by code.';

create index barcodes_product_idx on public.barcodes (product_id);
-- `code` already has a unique index from the UNIQUE constraint, which is
-- exactly the lookup path the scanner uses (WHERE code = :scanned_value).

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.barcodes enable row level security;

-- Catalog data is public: browsing/scanning must work before login.
create policy "categories_select_all" on public.categories for select to anon, authenticated using (true);
create policy "categories_admin_write" on public.categories for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "products_select_active" on public.products for select
  to anon, authenticated
  using (status = 'active' or created_by = auth.uid() or public.is_admin());

create policy "products_insert_authenticated" on public.products for insert
  to authenticated
  with check (created_by = auth.uid());

create policy "products_update_own_pending_or_admin" on public.products for update
  to authenticated
  using ((created_by = auth.uid() and status = 'pending') or public.is_admin())
  with check ((created_by = auth.uid() and status = 'pending') or public.is_admin());

create policy "products_delete_admin" on public.products for delete
  to authenticated
  using (public.is_admin());

create policy "barcodes_select_all" on public.barcodes for select to anon, authenticated using (true);

create policy "barcodes_insert_with_product" on public.barcodes for insert
  to authenticated
  with check (
    exists (
      select 1 from public.products p
      where p.id = product_id and (p.created_by = auth.uid() or public.is_admin())
    )
  );

create policy "barcodes_admin_write" on public.barcodes for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "barcodes_admin_delete" on public.barcodes for delete to authenticated
  using (public.is_admin());
create table public.stores (
  id uuid primary key default extensions.gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  store_type text not null default 'supermarket'
    check (store_type in ('supermarket', 'hypermarket', 'wholesale', 'sari_sari', 'other')),
  logo_url text,
  created_at timestamptz not null default now()
);

comment on table public.stores is
  'Store chains (SM Supermarket, Puregold, Robinsons, DALI, Savemore, WalterMart, Landers, S&R) plus generic "Sari-Sari Store" and "Other" for community entries.';

create table public.store_branches (
  id uuid primary key default extensions.gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  branch_name text not null,
  address text,
  city text,
  province text,
  location extensions.geography(point, 4326),
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.store_branches is
  'A physical branch of a store chain. location is a PostGIS geography point used for nearest-branch queries via ST_DWithin/ST_Distance (see nearby_branches() RPC).';

create index store_branches_store_idx on public.store_branches (store_id);
create index store_branches_location_idx on public.store_branches using gist (location);
create index store_branches_city_idx on public.store_branches (city);

create trigger store_branches_set_updated_at
  before update on public.store_branches
  for each row execute function public.set_updated_at();

alter table public.stores enable row level security;
alter table public.store_branches enable row level security;

create policy "stores_select_all" on public.stores for select to anon, authenticated using (true);
create policy "stores_admin_write" on public.stores for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "store_branches_select_all" on public.store_branches for select to anon, authenticated using (true);

-- Community members can add a branch (e.g. a sari-sari store not yet in
-- the catalog); edits/removals are admin-only to prevent vandalism of
-- location data other users depend on for "nearby stores."
create policy "store_branches_insert_authenticated" on public.store_branches for insert
  to authenticated with check (true);
create policy "store_branches_admin_update" on public.store_branches for update
  to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "store_branches_admin_delete" on public.store_branches for delete
  to authenticated using (public.is_admin());
-- prices is append-only: every row is one observation of "this product cost
-- this much at this branch on this date," never mutated after moderation.
-- "Current price" and "price history" are both just queries over this one
-- table (see the product_price_summary view in a later migration) — this
-- avoids ever having two representations of the same fact that can drift
-- out of sync.
create table public.prices (
  id uuid primary key default extensions.gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  branch_id uuid not null references public.store_branches(id) on delete cascade,
  price numeric(10, 2) not null check (price > 0 and price < 1000000),
  currency text not null default 'PHP',
  source text not null default 'user_report'
    check (source in ('official', 'user_report', 'receipt_ocr', 'shelf_photo')),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'flagged', 'rejected')),
  photo_url text,
  receipt_id uuid,
  reported_by uuid references public.profiles(id) on delete set null,
  reported_at timestamptz not null default now(),
  verified_by uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);

comment on table public.prices is
  'Append-only price observations. Never UPDATE the price/product/branch of an existing row — insert a new observation instead. status is the moderation gate: only approved rows are publicly visible.';
comment on column public.prices.status is
  'pending: awaiting review (default for user_report). approved: publicly visible, counts toward price history/averages. flagged: auto-flagged as a statistical outlier, needs admin review. rejected: hidden, kept for audit/fraud pattern detection.';

-- Hot path index: "current approved prices for product X, cheapest first /
-- most recent first" and "price history for product X at branch Y."
create index prices_product_branch_status_idx
  on public.prices (product_id, branch_id, status, reported_at desc);
create index prices_product_status_idx on public.prices (product_id, status, reported_at desc);
create index prices_reported_by_idx on public.prices (reported_by);
create index prices_status_idx on public.prices (status) where status in ('pending', 'flagged');

-- No updated_at / updated_at trigger here on purpose: observations are
-- immutable facts, not editable records (only `status`/`verified_*`
-- transition via the admin moderation policy below).

alter table public.prices enable row level security;

-- Approved prices are the product itself — visible to everyone, logged in
-- or not. Non-approved rows are only visible to the person who submitted
-- them (so they can see "pending review") and to admins/moderators.
create policy "prices_select_approved_or_own" on public.prices for select
  to anon, authenticated
  using (
    status = 'approved'
    or reported_by = auth.uid()
    or public.is_admin()
  );

create policy "prices_insert_authenticated" on public.prices for insert
  to authenticated
  with check (reported_by = auth.uid());

-- Submitters cannot edit a price after submitting (append-only). Only
-- admins can transition status (approve/flag/reject) or attach a
-- verifier — this is the moderation workflow from spec section 4.
create policy "prices_admin_update" on public.prices for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "prices_admin_delete" on public.prices for delete
  to authenticated
  using (public.is_admin());

-- Auto-flag statistically implausible submissions for review instead of
-- silently trusting them. This is the "detect incorrect prices / unusual
-- spikes" AI feature's cheap, deterministic first line of defense — a
-- heavier model-based pass can layer on top later without changing this
-- contract (new price rows still land as pending/flagged either way).
create or replace function public.flag_price_outliers()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  trailing_avg numeric;
  trailing_stddev numeric;
  trailing_count integer;
begin
  select avg(price), stddev_pop(price), count(*)
    into trailing_avg, trailing_stddev, trailing_count
  from public.prices
  where product_id = new.product_id
    and status = 'approved'
    and reported_at > now() - interval '30 days';

  if trailing_avg is not null and trailing_avg > 0 then
    if new.price > trailing_avg * 2.5
      or new.price < trailing_avg * 0.4
      -- Require at least 5 approved samples before trusting stddev: with
      -- very few observations, stddev_pop is tiny by chance and flags
      -- ordinary price variation (e.g. two nearly-identical approved
      -- prices make a third, perfectly normal price look like an outlier).
      or (trailing_count >= 5 and trailing_stddev is not null and trailing_stddev > 0
          and abs(new.price - trailing_avg) > 3 * trailing_stddev)
    then
      new.status := 'flagged';
    end if;
  end if;

  return new;
end;
$$;

comment on function public.flag_price_outliers() is
  'BEFORE INSERT guard: routes a new price to flagged (instead of pending) when it deviates >2.5x/<0.4x the trailing 30-day approved average, or (with >=5 prior samples) >3 stddev from it. Flagged rows require explicit admin review before counting toward public price data.';

create trigger prices_flag_outliers
  before insert on public.prices
  for each row execute function public.flag_price_outliers();
create table public.receipts (
  id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  branch_id uuid references public.store_branches(id) on delete set null,
  image_url text not null,
  ocr_status text not null default 'pending'
    check (ocr_status in ('pending', 'processing', 'completed', 'failed')),
  ocr_raw jsonb,
  total_amount numeric(10, 2),
  purchased_at timestamptz,
  created_at timestamptz not null default now()
);

comment on table public.receipts is
  'Uploaded receipt photos. The ocr-receipt Edge Function reads image_url, calls a vision/OCR model, and writes structured line items to ocr_raw. The user then confirms which lines become prices rows (see prices.receipt_id) — OCR output is never auto-published.';

create index receipts_user_idx on public.receipts (user_id, created_at desc);
create index receipts_ocr_status_idx on public.receipts (ocr_status) where ocr_status in ('pending', 'processing');

-- Now that receipts exists, wire up the forward reference from prices.
alter table public.prices
  add constraint prices_receipt_id_fkey
  foreign key (receipt_id) references public.receipts(id) on delete set null;

create index prices_receipt_idx on public.prices (receipt_id) where receipt_id is not null;

alter table public.receipts enable row level security;

create policy "receipts_select_own_or_admin" on public.receipts for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy "receipts_insert_own" on public.receipts for insert
  to authenticated
  with check (user_id = auth.uid());

-- Users can't hand-edit OCR results (that would defeat the point of OCR
-- verification); only the service-role Edge Function writes ocr_status/
-- ocr_raw, which bypasses RLS entirely. Admins retain visibility for
-- moderation via the select policy above.
create table public.shopping_lists (
  id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null default 'My List',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.shopping_list_items (
  id uuid primary key default extensions.gen_random_uuid(),
  list_id uuid not null references public.shopping_lists(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  quantity integer not null default 1 check (quantity > 0),
  created_at timestamptz not null default now(),
  unique (list_id, product_id)
);

comment on table public.shopping_list_items is
  'One row per product on a list. Per-supermarket total cost (spec feature 8) is computed at read time from product_price_summary per branch/chain, not stored here, so totals always reflect current prices.';

create index shopping_lists_user_idx on public.shopping_lists (user_id);
create index shopping_list_items_list_idx on public.shopping_list_items (list_id);

create trigger shopping_lists_set_updated_at
  before update on public.shopping_lists
  for each row execute function public.set_updated_at();

alter table public.shopping_lists enable row level security;
alter table public.shopping_list_items enable row level security;

create policy "shopping_lists_owner_all" on public.shopping_lists for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "shopping_list_items_owner_all" on public.shopping_list_items for all
  to authenticated
  using (exists (select 1 from public.shopping_lists l where l.id = list_id and l.user_id = auth.uid()))
  with check (exists (select 1 from public.shopping_lists l where l.id = list_id and l.user_id = auth.uid()));
create table public.favorites (
  id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);

create index favorites_user_idx on public.favorites (user_id, created_at desc);

create table public.price_alerts (
  id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  branch_id uuid references public.store_branches(id) on delete cascade,
  target_price numeric(10, 2) not null check (target_price > 0),
  is_active boolean not null default true,
  triggered_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, product_id, branch_id)
);

comment on column public.price_alerts.branch_id is
  'NULL means "any store" — alert fires when the lowest approved price anywhere drops to or below target_price. A specific branch_id scopes the alert to just that branch.';

create index price_alerts_active_idx on public.price_alerts (product_id, is_active) where is_active = true;
create index price_alerts_user_idx on public.price_alerts (user_id);

create table public.notifications (
  id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('price_drop', 'report_approved', 'report_rejected', 'badge_earned', 'system')),
  title text not null,
  body text not null,
  data jsonb,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index notifications_user_idx on public.notifications (user_id, is_read, created_at desc);

alter table public.favorites enable row level security;
alter table public.price_alerts enable row level security;
alter table public.notifications enable row level security;

create policy "favorites_owner_all" on public.favorites for all
  to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "price_alerts_owner_all" on public.price_alerts for all
  to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "notifications_select_own" on public.notifications for select
  to authenticated using (user_id = auth.uid());

-- Users may only mark their own notifications read, never change type/body/
-- data (that would let a user forge notification content client-side).
create policy "notifications_update_read_state_own" on public.notifications for update
  to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and type = (select n.type from public.notifications n where n.id = id)
    and title = (select n.title from public.notifications n where n.id = id)
    and body = (select n.body from public.notifications n where n.id = id)
  );

-- No client INSERT policy: notifications are only created by Edge
-- Functions (price-alert checker, moderation-decision webhook, badge
-- award logic) using the service role, which bypasses RLS.
-- "reports" here means user-filed moderation flags ("this price looks
-- fake", "this product listing is wrong/inappropriate") — distinct from
-- `prices`, which is the price submissions themselves. This is the table
-- the admin dashboard's "detect fake reports" queue reads from.
create table public.reports (
  id uuid primary key default extensions.gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('price', 'product', 'store_branch')),
  target_id uuid not null,
  reason text not null check (reason in ('incorrect_price', 'fake', 'duplicate', 'inappropriate', 'other')),
  description text,
  status text not null default 'open' check (status in ('open', 'reviewed', 'dismissed', 'action_taken')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

comment on column public.reports.target_id is
  'Polymorphic reference (id of a prices/products/store_branches row per target_type). No FK constraint since it targets different tables — integrity is enforced app-side and by the admin review UI, matching the flexibility this moderation queue needs across target types.';

create index reports_status_idx on public.reports (status, created_at desc);
create index reports_target_idx on public.reports (target_type, target_id);
create index reports_reporter_idx on public.reports (reporter_id);

alter table public.reports enable row level security;

create policy "reports_select_own_or_admin" on public.reports for select
  to authenticated
  using (reporter_id = auth.uid() or public.is_admin());

create policy "reports_insert_authenticated" on public.reports for insert
  to authenticated
  with check (reporter_id = auth.uid());

create policy "reports_admin_update" on public.reports for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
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
-- Real-time "what does this cost right now at each branch" view. A regular
-- (non-materialized) view so it's always current — it's exactly the query
-- behind the price-comparison list (spec: "SM ₱18, Puregold ₱16, DALI ₱15
-- ..."), and showing a stale price here would be actively misleading.
-- security_invoker ensures it's evaluated under the querying user's RLS,
-- not the migration-running owner's — otherwise a view can silently leak
-- rows the caller shouldn't see.
create view public.latest_branch_prices
with (security_invoker = true) as
select distinct on (p.product_id, p.branch_id)
  p.id as price_id,
  p.product_id,
  p.branch_id,
  p.price,
  p.reported_at,
  p.source
from public.prices p
where p.status = 'approved'
order by p.product_id, p.branch_id, p.reported_at desc;

comment on view public.latest_branch_prices is
  'Most recent approved price per (product, branch). This is the primary read path for the price comparison screen.';

-- Aggregate stats (avg/min/max/sample count) per product, over a 90-day
-- window. This backs the product detail screen ("average price / lowest /
-- highest") without aggregating the full prices table on every page view.
-- Materialized + refreshed on a schedule (see refresh_product_price_summary
-- below) because it's an aggregate over public data only, so a few minutes
-- of staleness is an acceptable tradeoff for O(1) reads at scale.
create materialized view public.product_price_summary as
select
  p.product_id,
  count(*) as sample_count,
  round(avg(p.price), 2) as avg_price,
  min(p.price) as min_price,
  max(p.price) as max_price,
  (array_agg(p.branch_id order by p.price asc))[1] as lowest_price_branch_id,
  max(p.reported_at) as last_reported_at
from public.prices p
where p.status = 'approved'
  and p.reported_at > now() - interval '90 days'
group by p.product_id;

create unique index product_price_summary_product_idx on public.product_price_summary (product_id);
grant select on public.product_price_summary to anon, authenticated;

create or replace function public.refresh_product_price_summary()
returns void
language sql
security definer
set search_path = public
as $$
  refresh materialized view concurrently public.product_price_summary;
$$;

comment on function public.refresh_product_price_summary() is
  'Intended to run on a schedule (pg_cron every 10-15 min, or an Edge Function cron in environments without pg_cron enabled) — not called from the client.';

-- Nearby branches, any store, ranked by distance. Backs a generic "stores
-- near me" view. Uses the GIST index on store_branches.location via
-- ST_DWithin, so this is an index scan, not a full-table haversine scan.
create or replace function public.nearby_branches(
  p_lat double precision,
  p_lng double precision,
  p_radius_meters integer default 5000,
  p_limit integer default 50
)
returns table (
  branch_id uuid,
  store_id uuid,
  store_name text,
  store_slug text,
  branch_name text,
  address text,
  distance_meters double precision
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    b.id as branch_id,
    s.id as store_id,
    s.name as store_name,
    s.slug as store_slug,
    b.branch_name,
    b.address,
    extensions.ST_Distance(b.location, extensions.ST_MakePoint(p_lng, p_lat)::extensions.geography) as distance_meters
  from public.store_branches b
  join public.stores s on s.id = b.store_id
  where b.is_active
    and b.location is not null
    and extensions.ST_DWithin(b.location, extensions.ST_MakePoint(p_lng, p_lat)::extensions.geography, p_radius_meters)
  order by distance_meters asc
  limit p_limit;
$$;

-- Nearby branches carrying a specific product, with their latest price —
-- this is spec feature 3 exactly ("Puregold Cubao - 1.2 km - ₱16").
create or replace function public.nearby_product_prices(
  p_product_id uuid,
  p_lat double precision,
  p_lng double precision,
  p_radius_meters integer default 5000,
  p_limit integer default 50
)
returns table (
  branch_id uuid,
  store_id uuid,
  store_name text,
  store_slug text,
  branch_name text,
  price numeric,
  reported_at timestamptz,
  distance_meters double precision
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    b.id as branch_id,
    s.id as store_id,
    s.name as store_name,
    s.slug as store_slug,
    b.branch_name,
    lp.price,
    lp.reported_at,
    extensions.ST_Distance(b.location, extensions.ST_MakePoint(p_lng, p_lat)::extensions.geography) as distance_meters
  from public.latest_branch_prices lp
  join public.store_branches b on b.id = lp.branch_id
  join public.stores s on s.id = b.store_id
  where lp.product_id = p_product_id
    and b.is_active
    and b.location is not null
    and extensions.ST_DWithin(b.location, extensions.ST_MakePoint(p_lng, p_lat)::extensions.geography, p_radius_meters)
  order by distance_meters asc
  limit p_limit;
$$;

-- Full price comparison for a product across every branch (no location
-- filter) — this is a plain RPC rather than a PostgREST-embedded nested
-- select on latest_branch_prices, because PostgREST's automatic
-- relationship inference for embeds relies on tracing a view column back
-- to a single source-table FK, which isn't reliable through a `DISTINCT
-- ON` view. An explicit function sidesteps that entirely.
create or replace function public.product_price_comparison(
  p_product_id uuid
)
returns table (
  branch_id uuid,
  store_id uuid,
  store_name text,
  store_slug text,
  branch_name text,
  price numeric,
  reported_at timestamptz
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    b.id as branch_id,
    s.id as store_id,
    s.name as store_name,
    s.slug as store_slug,
    b.branch_name,
    lp.price,
    lp.reported_at
  from public.latest_branch_prices lp
  join public.store_branches b on b.id = lp.branch_id
  join public.stores s on s.id = b.store_id
  where lp.product_id = p_product_id
  order by lp.price asc;
$$;

grant execute on function public.product_price_comparison(uuid) to anon, authenticated;

-- Self-service daily check-in: fixed +5 points, once per calendar day,
-- idempotent via the unique(user_id, checkin_date) constraint. Safe to
-- expose directly to authenticated clients (unlike award_points, which
-- takes an arbitrary point value and is service-role only) because the
-- reward is fixed and the frequency is enforced by the DB constraint, not
-- by client honesty.
create or replace function public.record_daily_checkin()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rows integer;
begin
  insert into public.daily_checkins (user_id, checkin_date)
  values (auth.uid(), current_date)
  on conflict (user_id, checkin_date) do nothing;

  get diagnostics v_rows = row_count;

  if v_rows = 0 then
    return 0;
  end if;

  perform public.award_points(auth.uid(), 5, 'daily_checkin', null);
  return 5;
end;
$$;

grant execute on function public.record_daily_checkin() to authenticated;
grant execute on function public.nearby_branches(double precision, double precision, integer, integer) to anon, authenticated;
grant execute on function public.nearby_product_prices(uuid, double precision, double precision, integer, integer) to anon, authenticated;

-- ---- Sample data (safe to delete later from the Table Editor) ----
-- Local/dev seed data. Run via `supabase db reset` (applies migrations then
-- this file) or `psql -f supabase/seed.sql` against a dev project. Not
-- intended for production — production store/category rows are entered via
-- the admin dashboard.

insert into public.stores (name, slug, store_type) values
  ('SM Supermarket', 'sm-supermarket', 'supermarket'),
  ('Puregold', 'puregold', 'supermarket'),
  ('Robinsons Supermarket', 'robinsons-supermarket', 'supermarket'),
  ('DALI', 'dali', 'supermarket'),
  ('Savemore', 'savemore', 'supermarket'),
  ('WalterMart', 'waltermart', 'supermarket'),
  ('Landers Superstore', 'landers', 'wholesale'),
  ('S&R Membership Shopping', 's-and-r', 'wholesale'),
  ('Sari-Sari Store', 'sari-sari-store', 'sari_sari'),
  ('Other', 'other', 'other')
on conflict (name) do nothing;

insert into public.categories (name, slug, icon, sort_order) values
  ('Noodles & Pasta', 'noodles-pasta', 'noodles', 1),
  ('Canned Goods', 'canned-goods', 'can', 2),
  ('Dairy & Milk', 'dairy-milk', 'milk', 3),
  ('Coffee & Beverages', 'coffee-beverages', 'coffee', 4),
  ('Rice & Grains', 'rice-grains', 'rice', 5),
  ('Cooking Oil & Condiments', 'cooking-oil-condiments', 'oil', 6),
  ('Snacks', 'snacks', 'snack', 7),
  ('Eggs', 'eggs', 'egg', 8)
on conflict (name) do nothing;

-- A few real, recognizable Philippine grocery products so the scanner and
-- product-detail screens have something real to show during development.
with cat as (select id, slug from public.categories)
insert into public.products (name, brand, category_id, unit_size, unit_value, unit_measure, status)
select v.name, v.brand, cat.id, v.unit_size, v.unit_value, v.unit_measure, 'active'
from (values
  ('Pancit Canton Original', 'Lucky Me!', 'noodles-pasta', '60g', 60, 'g'),
  ('Corned Beef', '555', 'canned-goods', '150g', 150, 'g'),
  ('Evaporated Milk', 'Bear Brand', 'dairy-milk', '370ml', 370, 'ml'),
  ('3-in-1 Coffee Original', 'Nescafe', 'coffee-beverages', '20g', 20, 'g'),
  ('Chocolate Drink Powder', 'Milo', 'coffee-beverages', '300g', 300, 'g')
) as v(name, brand, category_slug, unit_size, unit_value, unit_measure)
join cat on cat.slug = v.category_slug;

-- NOTE: these barcode values are illustrative placeholders for local
-- development/testing only (they are not verified against the real
-- printed EAN-13 codes) — replace with scanner-verified codes before
-- treating this data as production catalog data.
insert into public.barcodes (product_id, code, symbology)
select p.id, v.code, 'ean13'
from (values
  ('Pancit Canton Original', '4800016641503'),
  ('Corned Beef', '4800735021018'),
  ('Evaporated Milk', '4800361318030'),
  ('3-in-1 Coffee Original', '4800361501012'),
  ('Chocolate Drink Powder', '4800361513015')
) as v(product_name, code)
join public.products p on p.name = v.product_name
on conflict (code) do nothing;

-- Sample branches around Metro Manila so "nearby stores" has real
-- coordinates to query against in development.
with br as (select id, slug from public.stores)
insert into public.store_branches (store_id, branch_name, address, city, province, location)
select br.id, v.branch_name, v.address, v.city, 'Metro Manila',
  extensions.ST_SetSRID(extensions.ST_MakePoint(v.lng, v.lat), 4326)::extensions.geography
from (values
  ('sm-supermarket', 'SM Hypermarket Cubao', 'Araneta City', 'Quezon City', 121.0537, 14.6193),
  ('puregold', 'Puregold Cubao', 'Gen. Roxas Ave', 'Quezon City', 121.0505, 14.6180),
  ('robinsons-supermarket', 'Robinsons Supermarket Ermita', 'Pedro Gil St', 'Manila', 120.9862, 14.5764),
  ('dali', 'DALI Katipunan', 'Katipunan Ave', 'Quezon City', 121.0743, 14.6350),
  ('savemore', 'Savemore Marikina', 'J.P. Rizal St', 'Marikina', 121.0925, 14.6345),
  ('waltermart', 'WalterMart Makati', 'Chino Roces Ave', 'Makati', 121.0198, 14.5657),
  ('landers', 'Landers Superstore Otis', 'Otis St', 'Manila', 120.9890, 14.6010),
  ('s-and-r', 'S&R Congressional', 'Congressional Ave', 'Quezon City', 121.0330, 14.6580)
) as v(store_slug, branch_name, address, city, lng, lat)
join br on br.slug = v.store_slug;

-- Approved sample prices for Pancit Canton Original so the price
-- comparison and product-detail screens have real data on first run,
-- matching the worked example in the product spec.
with p as (select id from public.products where name = 'Pancit Canton Original'),
     b as (select sb.id, s.slug from public.store_branches sb join public.stores s on s.id = sb.store_id)
insert into public.prices (product_id, branch_id, price, source, status, reported_at)
select p.id, b.id, v.price, 'official', 'approved', now() - (v.days_ago || ' days')::interval
from (values
  ('sm-supermarket', 18.00, 2),
  ('puregold', 16.00, 1),
  ('dali', 15.00, 0),
  ('robinsons-supermarket', 17.00, 3),
  ('sm-supermarket', 18.50, 20),
  ('puregold', 16.50, 15),
  ('dali', 15.50, 10)
) as v(store_slug, price, days_ago)
join b on b.slug = v.store_slug
cross join p
order by v.days_ago desc;

refresh materialized view public.product_price_summary;
