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
