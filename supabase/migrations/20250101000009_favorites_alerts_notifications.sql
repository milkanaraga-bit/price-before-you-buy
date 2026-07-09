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
