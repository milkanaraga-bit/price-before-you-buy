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
