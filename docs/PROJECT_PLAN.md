# Price Before You Buy — Project Plan

A mobile app that helps Filipinos compare grocery prices across supermarkets
and sari-sari stores before buying, via barcode scanning, community price
reporting, and price history.

This document is the source of truth for architecture decisions. Every
non-obvious choice below states the alternatives considered and why they
lost, so future contributors don't re-litigate settled tradeoffs.

---

## 1. Product Scope Recap

- Scan a barcode → see the same product's price at SM, Puregold, Robinsons,
  DALI, Savemore, WalterMart, Landers, S&R, and community-reported sari-sari
  store prices, sorted cheapest first, with the best price highlighted and
  savings vs. the highest price called out.
- Nearby branches (GPS + Google Maps) ranked by distance with their price.
- Community price reporting (photo of shelf tag, receipt OCR, or manual
  entry), price history graph, price-drop push alerts, favorites, shopping
  lists with per-supermarket total comparison, search, rewards/gamification,
  and an admin dashboard for moderation and analytics.

## 2. Guiding Architectural Principles

1. **Server does the trusted work.** Anything that determines "what price is
   true," reward points, or moderation status is computed in Postgres
   (RLS + triggers + RPC functions) or Edge Functions — never trusted from
   the client. Clients submit *evidence* (a reported price + optional
   photo); the server decides what's authoritative.
2. **Offline-tolerant, not offline-first.** Grocery price data must be fresh
   to be useful, so we don't build a full offline sync engine (expensive,
   and stale prices are actively harmful — "DALI is ₱15" from two weeks ago
   might be wrong). We do cache the last-viewed product/list locally
   (React Query cache) so the UI doesn't blank out on a flaky connection.
3. **One source of price truth, many observations.** `prices` stores every
   individual observation (official scrape, user report, receipt OCR). We
   never overwrite a price row; we insert new ones and derive "current
   price" via a query/materialized view. This gives us price history for
   free and makes fraud review possible (you can see who reported what).
4. **Everything a user can see is governed by RLS**, not app-layer checks.
   The Supabase anon/authenticated key is public by design (it ships in the
   app bundle), so Postgres Row Level Security is the actual security
   boundary, not a "trust the client" convention.
5. **Feature-first folder structure**, not type-first. A screen, its hooks,
   its API calls, and its components live together per feature. This scales
   better than `screens/`, `hooks/`, `api/` top-level buckets once you have
   15+ features — you stop hunting across four directories to change one
   flow.

## 3. Tech Stack — and why

| Layer | Choice | Why this, not the alternative |
|---|---|---|
| App framework | **Expo (React Native, TypeScript)**, Expo Router *not* used — plain React Navigation | Expo gives managed builds (EAS), OTA updates, and first-party camera/location/notifications modules, which matters a lot for a small team shipping to both stores. We use **React Navigation** directly (per spec) instead of Expo Router's file-based routing because the nested auth/tab/stack structure here (gated auth flow, modal scanner, deep-linkable product screens) is easier to reason about as explicit navigator trees than inferring it from a file tree, and React Navigation's typed params are what the rest of the stack already assumes. |
| Language | **TypeScript everywhere**, strict mode | Price and currency math is exactly the kind of code where a `string`/`number` mixup silently costs a user real money. Strict TS catches that at compile time. |
| Styling | **NativeWind (Tailwind for RN)** | Keeps design tokens (the green palette, spacing scale) in one config, and is fast to write consistent screens with. Avoids a hand-rolled `StyleSheet.create` per component, which drifts in spacing/color over time. |
| Backend | **Supabase** (Postgres + Auth + Storage + Edge Functions + Realtime) | We need relational integrity (a price *must* belong to a real product and a real branch), geospatial queries (nearby stores), row-level security, and file storage (receipt/shelf photos) — Supabase gives us all four on one Postgres instance instead of stitching together Firebase (NoSQL, weak relational queries) + a separate Postgres + a separate storage bucket. Edge Functions (Deno) run our OCR/AI calls server-side so API keys never touch the client. |
| Maps | **Google Maps API** (`react-native-maps` + Google provider, Places/Geocoding via a proxied Edge Function) | Required by spec; Google's Philippines POI/address coverage is materially better than Apple Maps or OSM for sari-sari stores and small supermarket branches. |
| Push | **Expo Push Notifications** | Free, works for both platforms through one API, integrates with EAS without needing our own APNs/FCM cert management for MVP. |
| Barcode | **`expo-camera`'s built-in `CodeScanner`** (not the deprecated `expo-barcode-scanner`) | `expo-barcode-scanner` is deprecated and removed in current Expo SDKs; `expo-camera`'s `onBarcodeScanned` on `<CameraView>` is the maintained path and supports EAN-13/UPC-A (the formats on PH grocery products) natively. |
| Charts | **Victory Native XL** | Actively maintained, Skia-backed (smooth on both platforms), good docs for the exact "line chart over time" case we need for price history. |
| State | **Zustand** for client/UI state (auth session, cart-in-progress, theme) + **TanStack Query (React Query)** for all server state (products, prices, lists) | Server data (prices, products) has cache invalidation, refetch-on-focus, and loading/error state needs that Zustand doesn't solve out of the box; hand-rolling that is how you get stale-price bugs. Zustand stays for genuinely local/client state. This is an addition to the spec's "Zustand" line, not a replacement — see §4. |
| Forms | **React Hook Form** | Uncontrolled inputs = no re-render per keystroke, matters on lower-end Android devices which are a large share of the PH market. |
| Validation | **Zod**, schemas shared between form validation and Edge Function input validation | One schema, two enforcement points (client UX + server truth), so a validation rule can't drift between "what the form allows" and "what the API accepts." |
| Deployment | **EAS Build + EAS Submit + EAS Update** | Managed signing/credentials, OTA JS updates for non-native changes (critical for a consumer app where you don't want a 2-week store review cycle to ship a price-bug fix). |

### 3.1 Why TanStack Query in addition to Zustand

The original spec lists Zustand alone for state management. In practice,
"list of prices for product X, refetch when the screen refocuses, dedupe
concurrent requests, show stale-while-revalidate" is server-cache logic,
and reimplementing it by hand in Zustand stores is a well-known source of
bugs (double fetches, stale UI after a mutation, no request dedup). TanStack
Query is added specifically for that layer; Zustand is kept for what it's
actually good at — ephemeral client state like "is the scanner sheet open,"
the current session, and draft shopping-list-in-progress state. This isn't
scope creep, it's using each tool for the state category it's designed for.

## 4. Folder Structure

```
price-before-you-buy/
├── App.tsx                      # entry, wraps providers
├── app.json                     # Expo config
├── eas.json                     # EAS build profiles (dev/preview/prod)
├── babel.config.js
├── tailwind.config.js           # NativeWind tokens = design system source
├── tsconfig.json
├── package.json
├── .env.example
├── src/
│   ├── api/                     # thin Supabase query/mutation functions, one file per domain
│   │   ├── auth.ts
│   │   ├── products.ts
│   │   ├── prices.ts
│   │   ├── stores.ts
│   │   ├── favorites.ts
│   │   └── ...
│   ├── components/
│   │   └── ui/                  # design-system primitives: Button, Card, Input, Badge, PriceTag...
│   ├── constants/
│   │   ├── theme.ts              # colors, spacing, radii, typography scale
│   │   └── config.ts             # store chain metadata, category enums
│   ├── features/                 # one folder per product feature — screens + hooks + local components
│   │   ├── auth/
│   │   │   ├── screens/
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   └── schemas.ts        # zod schemas for this feature's forms
│   │   ├── scanner/
│   │   ├── products/
│   │   ├── search/
│   │   ├── shopping-lists/        # Phase 4 (scaffolded)
│   │   ├── favorites/             # Phase 4 (scaffolded)
│   │   ├── rewards/                # Phase 4 (scaffolded)
│   │   └── profile/
│   ├── navigation/
│   │   ├── RootNavigator.tsx      # switches Auth vs Main based on session
│   │   ├── AuthNavigator.tsx
│   │   ├── MainTabNavigator.tsx
│   │   ├── ProductStackNavigator.tsx
│   │   └── types.ts               # typed param lists
│   ├── store/                     # zustand stores (client state only)
│   │   ├── useAuthStore.ts
│   │   └── useUiStore.ts
│   ├── lib/
│   │   ├── supabase.ts            # Supabase client singleton
│   │   ├── queryClient.ts         # TanStack Query client + persisted cache
│   │   └── notifications.ts       # Expo push registration helpers
│   ├── types/
│   │   ├── database.ts            # generated from `supabase gen types typescript`
│   │   └── models.ts              # app-level derived types
│   ├── utils/
│   │   ├── currency.ts            # peso formatting, savings math
│   │   ├── distance.ts            # haversine, "1.2 km" formatting
│   │   └── validation.ts
│   └── hooks/                     # cross-feature hooks (useLocation, useDebounce...)
├── supabase/
│   ├── migrations/                # numbered SQL migrations, see docs/DATABASE.md
│   ├── functions/                 # Edge Functions (Deno): ocr-receipt, price-alert-check, ai-suggest-alternatives
│   └── seed.sql
├── docs/
│   ├── PROJECT_PLAN.md            # this file
│   └── DATABASE.md
└── .github/workflows/ci.yml
```

**Why feature-first over layer-first:** with layer-first (`screens/`,
`components/`, `hooks/` at top level) every new feature touches four
directories and nothing tells you which files belong together six months
later. Feature-first keeps `features/scanner/` self-contained — anyone
working on the scanner reads one folder, not four. Shared, truly
cross-feature primitives (Button, Card) still live in `components/ui`, and
cross-feature hooks live in `hooks/`, so the split is "does another feature
need this," not "what kind of file is this."

## 5. Database Design Summary

Full DDL and RLS policy rationale live in `docs/DATABASE.md`. Summary of
the entity model:

- `profiles` (1:1 with `auth.users`) → `reward_points_ledger`, `badges`,
  `user_badges`, `reports`, `favorites`, `shopping_lists`, `notifications`.
- `products` ← `barcodes` (1:many — a product can have multiple barcode
  variants/pack sizes), `products.category`.
- `stores` (the 8 chains + "sari-sari"/"other") → `store_branches`
  (1:many, has lat/lng) → `prices` (many, each a single observation tied to
  a branch + product + reporter).
- `receipts` (OCR uploads) → can generate multiple `prices` rows.
- `price_alerts` (user wants a push when product X ≤ ₱Y).
- `shopping_lists` → `shopping_list_items` (product + qty).

Prices are **append-only observations**, not a mutable "current price"
column — see principle #3 above. "Current price per branch" and "price
history" are both just queries/views over the same table.

## 6. AI Features — approach and why each is server-side

| Feature | Approach |
|---|---|
| OCR receipt scanning | Edge Function calls a vision-capable model (or a dedicated OCR API) on the uploaded receipt image in Storage, extracts store name/branch guess/line items/prices/date, returns a structured draft for the user to confirm before it's inserted as `prices` rows. Never auto-inserts without user confirmation — OCR errors would otherwise pollute price data. |
| Detect incorrect prices / unusual spikes | A Postgres function + scheduled Edge Function flags a new price report if it deviates > N standard deviations from the trailing 30-day median for that product+branch, or is outside [avg × 0.4, avg × 2.5] sanity bounds. Flagged rows go to `reports.status = 'flagged'` for admin/community review instead of auto-publishing. |
| Suggest cheaper alternatives | A query-time feature, not a model call for MVP: given a product's category + tags, rank other products in the same category by lowest current price. Reserve an actual embedding-similarity model for a later iteration once there's enough product catalog depth for it to beat the simple category-based rule. |
| Predict future price trends | Scheduled Edge Function computes a simple linear/seasonal trend over each product's price history (e.g. moving average + slope) and stores a `trend` (`rising`/`falling`/`stable`) on a materialized summary table the app reads — cheap, explainable, and good enough for "is now a good time to buy," which is the actual user need. A heavier forecasting model is a Phase 5+ upgrade once there's enough historical data density to justify it. |

None of these ship as literal placeholder code — but OCR and trend/anomaly
detection depend on Edge Functions and real historical data volume that
don't exist on day one of a repo, so they're built in Phase 3/5 against the
schema laid down now, with the schema already shaped to support them
(`reports.status`, `prices` append-only, etc.).

## 7. Security & RLS Approach

- Every table has RLS enabled from migration 0001. Default-deny; explicit
  `SELECT`/`INSERT`/`UPDATE`/`DELETE` policies per role.
- Public read (unauthenticated + authenticated) on `products`, `barcodes`,
  `stores`, `store_branches`, and *approved* `prices` — this data is the
  product itself and needs to be visible pre-login (browsing before signup
  is standard for consumer apps).
- `prices.status` gates visibility: `approved` rows are publicly readable;
  `pending`/`flagged`/`rejected` rows are only readable by their submitter
  and admins. This is what "the system should verify reports" (spec §4)
  maps to in the data model.
- Writes to `prices`, `reports`, `receipts`, `favorites`, `shopping_lists`,
  `price_alerts`, `notifications` require `auth.uid()` to match the row's
  owner — enforced in policy, not just hidden in the UI.
- `reward_points_ledger` is **insert-only from Edge Functions using the
  service role**, never directly from the client — otherwise any user could
  `INSERT` themselves infinite points. The client can `SELECT` its own
  ledger to display a balance.
- Admin actions (`approve`/`reject` a report, ban a user) go through Edge
  Functions that check a `profiles.role = 'admin'` claim server-side, not
  through direct table writes gated by a client-side "is admin" flag.

## 8. Testing Strategy

- **Unit tests** (Jest): pure logic — `utils/currency.ts` (peso formatting,
  savings calculation), `utils/distance.ts` (haversine), Zod schemas, and
  any price-aggregation helpers. This is the highest-value test surface
  because it's exactly the "get the money math wrong" risk area.
- **Component tests** (React Native Testing Library): design-system
  primitives (`Button`, `PriceTag`) and feature components with logic
  branches (e.g. `PriceComparisonList` sorting/highlighting the best
  price).
- **Integration tests against Supabase**: RLS policies are tested with the
  Supabase CLI's local Postgres (via `supabase start` in CI) using a
  script that asserts, e.g., "user A cannot read user B's pending price
  report" and "anon can read approved prices but not pending ones." RLS
  bugs are security bugs, so they're tested like security bugs, not left
  to manual QA.
- **E2E**: deferred to post-Phase-2 (Detox or Maestro against a real build)
  once the core scan→compare flow is stable enough that E2E tests aren't
  rewritten every week.

## 9. CI/CD

`.github/workflows/ci.yml` runs on every push/PR:
1. `npm ci`
2. `npm run lint` (ESLint)
3. `npm run typecheck` (`tsc --noEmit`)
4. `npm test` (Jest, with coverage threshold on `src/utils` and `src/api`)

EAS builds are triggered manually / on release tags rather than on every
merge to `main` (build minutes are not free and most merges aren't
release-ready) — `eas build --profile production` and `eas submit` are run
as a deliberate release step, documented in `eas.json`'s profiles
(`development`, `preview`, `production`).

## 10. Scalability Notes (target: millions of users)

- **Read-heavy workload**: price lookups vastly outnumber price
  submissions. Postgres indexes are built around the read path (see
  `docs/DATABASE.md` §Indexes) — `(product_id, branch_id, status,
  reported_at desc)` is the hot index for "current price at this branch."
- **Materialized aggregates**: `product_price_summary` (avg/min/max per
  product) is a materialized view refreshed on a schedule (Edge Function
  cron via `pg_cron`), not computed on every product-detail request — so
  product detail screens stay O(1) reads instead of aggregating the full
  `prices` table per view.
- **Geospatial queries** use PostGIS (`store_branches.location geography`
  column + a GIST index) for "nearby stores," which is O(log n) via the
  index instead of scanning every branch and computing haversine in
  application code.
- **Storage**: receipt/shelf photos go to Supabase Storage with a
  lifecycle policy — originals are compressed client-side before upload
  (already-approved reports don't need the original resolution kept
  forever).
- **Edge Functions** are stateless and horizontally scale by design
  (Deno Deploy under the hood); nothing in this design assumes a single
  long-lived server process.
- **Connection pooling**: Supabase's pooled connection string (PgBouncer,
  transaction mode) is used for anything hit at request time; the direct
  connection is reserved for migrations only.

## 11. Development Phases

**Phase 1 — Foundation** (this delivery)
Auth (sign up/in/out, session persistence), barcode scanning, product
database + product detail screen with real price aggregation, base
navigation shell, design system.

**Phase 2 — Compare & Discover**
Full price comparison list UI polish, nearby stores via PostGIS + Google
Maps, search with full-text index (`pg_trgm` / `tsvector` on
`products.name`).

**Phase 3 — Community & Trust**
Price submission flows (manual, shelf photo, receipt OCR via Edge
Function), report review queue, admin dashboard (web, separate Next.js app
or Supabase Studio + custom views — see note below), anomaly flagging.

**Phase 4 — Retention**
Shopping lists with per-supermarket total comparison, favorites, price-drop
push alerts (Edge Function cron checks `price_alerts` against new
`prices` rows), rewards/points/badges/leaderboard.

**Phase 5 — Intelligence & Scale**
Trend prediction, "cheaper alternative" suggestions, analytics dashboard,
performance passes (query plans, index tuning, image CDN/caching), load
testing.

> **Admin dashboard note:** an admin dashboard is a web-oriented, desk-based
> tool (tables, filters, bulk actions) — it does not belong inside the
> React Native mobile app. It's planned as a separate small Next.js app in
> a `admin/` workspace (or `apps/admin` if this repo becomes a monorepo)
> in Phase 3, authenticated via the same Supabase project with a
> `role = 'admin'` check, reusing the same generated DB types. This keeps
> the mobile bundle free of admin-only code and lets the admin tool use
> a UI paradigm (data tables) mobile isn't good at.

## 12. What's real in this delivery vs. what's scaffolded

To be explicit about the "no placeholder code" requirement: Phase 1 screens
(auth, scanner, product detail, price comparison) are fully wired to a real
Postgres schema with real RLS, real Zod validation, and real Supabase
queries — there is no mock data layer to swap out later. Search (Phase 2)
ships with a real, working full-text query rather than being stubbed, since
it shares the exact `products`/`prices` query layer Phase 1 needed anyway.
Screens explicitly out of scope for this delivery (shopping lists,
favorites detail, rewards, receipt OCR, admin) are present in navigation as
clearly labeled "coming soon" screens — they are not faked with hardcoded
data that looks functional but isn't; they say what they are.
