# Database Design

Postgres (via Supabase). All DDL lives in `supabase/migrations/`, applied in
filename order. This doc explains the *shape* of the schema; read the
migration files themselves for full column comments and RLS policy text —
every non-obvious choice has an inline `comment on` or SQL comment at the
point it's made, so this doc stays a map, not a duplicate of the SQL.

## Entity-Relationship Overview

```
auth.users (Supabase-managed)
   │ 1:1 (trigger-created)
   ▼
profiles ──┬──< favorites >── products
           ├──< price_alerts >── products
           ├──< shopping_lists ──< shopping_list_items >── products
           ├──< reports
           ├──< receipts ──< prices (via receipt_id)
           ├──< reward_points_ledger
           ├──< user_badges >── badges
           ├──< daily_checkins
           └──< notifications

categories ──< products ──< barcodes
                  │
                  └──< prices >── store_branches ──< stores
```

## Tables

| Table | Purpose |
|---|---|
| `profiles` | Public user record, 1:1 with `auth.users`. Holds denormalized `reward_points`. |
| `categories` | Lookup table for product categories. |
| `products` | Canonical catalog entries. `status` gates community-submitted products pending moderation. |
| `barcodes` | Barcode → product lookup; one product can have several (pack-size variants). |
| `stores` | The 8 named chains + `sari_sari`/`other`. |
| `store_branches` | Physical locations, with a PostGIS `geography(point)` for distance queries. |
| `prices` | **Append-only** price observations. Never updated except `status`/`verified_*` by an admin. This is the core table — see §Append-only prices below. |
| `receipts` | Uploaded receipt images + OCR output, which a user confirms into `prices` rows. |
| `shopping_lists` / `shopping_list_items` | User grocery lists. |
| `favorites` | Saved products. |
| `price_alerts` | "Notify me at ₱X" subscriptions. |
| `notifications` | In-app/push notification records (service-role written only). |
| `reports` | Moderation flags against a price/product/branch (fake, duplicate, incorrect...). |
| `badges` / `user_badges` | Gamification catalog + awarded badges. |
| `daily_checkins` | One row per user per day, backs the daily check-in reward. |
| `reward_points_ledger` | **Append-only** ledger; `profiles.reward_points` is a cache kept in sync by trigger. |

## Why prices is append-only

A naive design stores "current price" as a mutable column on
`products` or a `product_branch_price` join row that gets `UPDATE`d. That
loses history (no graph), and it makes "who submitted the price that turned
out to be fraudulent" un-auditable after the fact — you'd need a separate
audit-log table shadowing every update, which is the same amount of data
modeled worse. Instead, `prices` never updates `price`/`product_id`/
`branch_id`/`reported_by` after insert; every new observation is a new row.
"Current price" (`latest_branch_prices` view) and "price history" (a
`select ... where product_id = ? and branch_id = ? order by reported_at`)
are both just queries over the same immutable log — one representation,
two read patterns, nothing to keep in sync.

## Moderation & the `status` state machine

`prices.status`: `pending → approved | flagged → (admin decision) → approved | rejected`.

- New user-submitted rows insert as `pending`.
- The `flag_price_outliers` trigger reroutes statistically implausible
  submissions (>2.5x / <0.4x the trailing 30-day approved average, or
  >3 standard deviations) to `flagged` at insert time — before they ever
  reach a public read.
- Only `approved` rows are visible to anon/other users (see RLS below);
  `pending`/`flagged` are visible to their submitter (so they can see
  "under review") and to admins.
- Admins transition status via the admin dashboard, which is a normal
  authenticated `UPDATE` gated by the `is_admin()` RLS check — there's no
  separate "admin API," just the same table with a stricter policy.

`products.status` follows the same idea for community-submitted new
products (`pending` until an admin approves, visible only to the submitter
+ admins until then).

`reports.status`: `open → reviewed | dismissed | action_taken`, driven
entirely by admin dashboard actions.

## Row Level Security

Every table has RLS **enabled** (default-deny). The policy shape repeats
three patterns throughout the schema:

1. **Public catalog data** (`categories`, `products` where `active`,
   `barcodes`, `stores`, `store_branches`, `prices` where `approved`,
   `badges`): `SELECT` granted to `anon` and `authenticated` — this is the
   product itself, browsable pre-login.
2. **Owner-only data** (`favorites`, `price_alerts`, `shopping_lists`,
   `shopping_list_items`, `receipts`, `notifications`,
   `reward_points_ledger`): `auth.uid() = user_id`, no cross-user access,
   admins get a read-only override where moderation needs visibility
   (`receipts`, `reward_points_ledger`).
3. **Service-role-only writes** (`notifications` inserts, `reward_points_ledger`
   inserts, `user_badges` inserts, `product_price_summary` refresh): no
   `INSERT` policy exists for `anon`/`authenticated` at all. The Supabase
   *service role key* (used only inside Edge Functions, never shipped to
   the app) bypasses RLS entirely, which is the only way these rows get
   written. This is what makes the rewards system tamper-proof — there's
   no client code path, correct or malicious, that can insert a ledger row.

`is_admin()` (a `SECURITY DEFINER` SQL function checking
`profiles.role = 'admin'` for `auth.uid()`) centralizes the admin check so
every admin-only policy reads the same way instead of repeating a subquery
that could drift.

## Indexes

| Index | Serves |
|---|---|
| `prices (product_id, branch_id, status, reported_at desc)` | The hot path: "current/history price for product X at branch Y." |
| `prices (product_id, status, reported_at desc)` | "All current branch prices for product X" (the comparison list). |
| `prices (status) where status in ('pending','flagged')` | Admin moderation queue — partial index keeps it tiny since most rows are `approved`. |
| `store_branches using gist (location)` | Nearest-branch queries via `ST_DWithin`/`ST_Distance` — O(log n), not a full scan + haversine in app code. |
| `products using gin (search_vector)` | Full-text search (`tsvector`, weighted name > brand). |
| `products using gin (name gin_trgm_ops)` | Fuzzy/typo-tolerant `ILIKE '%...%'` search fallback and autocomplete. |
| `barcodes (code)` (unique constraint) | The scanner's exact-match lookup path. |
| `favorites/shopping_lists/receipts/notifications (user_id, ...)` | Every "my stuff" screen query. |

## Views & Functions

- `latest_branch_prices` — real-time "current price per (product, branch)",
  `security_invoker = true` so it respects the querying user's RLS instead
  of the view owner's.
- `product_price_summary` — materialized, avg/min/max/sample-count per
  product over a 90-day window, refreshed via
  `refresh_product_price_summary()` on a schedule (`pg_cron` in Supabase,
  or an Edge Function cron trigger where `pg_cron` isn't available). Reads
  from this are O(1) instead of aggregating `prices` per page view.
- `nearby_branches(lat, lng, radius, limit)` — any store within radius,
  ranked by distance.
- `nearby_product_prices(product_id, lat, lng, radius, limit)` — same, but
  joined to `latest_branch_prices` for a specific product. This is the
  direct backing query for spec feature 3 ("Nearby Prices").
- `record_daily_checkin()` — the one reward action safe to expose directly
  to authenticated clients (fixed +5 points, DB-enforced once/day via the
  `unique(user_id, checkin_date)` constraint).
- `award_points(user_id, points, reason, reference_id)` — the only way
  `reward_points_ledger` gets written; `EXECUTE` is revoked from
  `anon`/`authenticated`, so it's callable only from Edge Functions running
  as the service role (or future trusted server-side triggers).

## Generating TypeScript types

The app never hand-writes DB row types. After any migration change:

```bash
supabase gen types typescript --project-id <project-ref> --schema public > src/types/database.ts
```

`src/api/*.ts` functions are typed against this generated file, so a schema
change that removes/renames a column becomes a compile error in the app
layer instead of a runtime surprise.
