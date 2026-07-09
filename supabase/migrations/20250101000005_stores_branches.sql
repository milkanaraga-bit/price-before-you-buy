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
