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
