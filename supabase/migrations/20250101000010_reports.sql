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
