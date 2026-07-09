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
