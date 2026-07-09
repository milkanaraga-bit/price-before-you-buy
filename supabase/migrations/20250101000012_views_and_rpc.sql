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
