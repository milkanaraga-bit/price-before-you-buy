# Price Before You Buy

A mobile app that helps Filipinos compare grocery prices across supermarkets
and sari-sari stores before buying — scan a barcode, see prices from SM,
Puregold, Robinsons, DALI, Savemore, WalterMart, Landers, S&R, and the
community, sorted cheapest first.

Read **[docs/PROJECT_PLAN.md](docs/PROJECT_PLAN.md)** first — it covers the
architecture, every major tech decision (and why), the folder structure,
testing/CI strategy, and the phased roadmap. **[docs/DATABASE.md](docs/DATABASE.md)**
covers the schema, RLS policies, and indexes in depth.

## What's implemented (Phase 1)

- Auth (sign up / sign in / forgot password), session persisted securely
  via an encrypted-AsyncStorage adapter (SecureStore alone is too small for
  Supabase session tokens — see `src/lib/largeSecureStore.ts`).
- Barcode scanning (`expo-camera`) → product lookup → price comparison,
  nearby-branch prices (PostGIS), and a 30-day price history chart.
- "Product not found" → community contribute-a-product flow.
- Search (full-text, `pg_trgm`-backed).
- Daily check-in / reward points balance (rest of the rewards system is
  Phase 4).
- A complete, RLS-secured Postgres schema for the *entire* feature set
  (shopping lists, favorites, price alerts, receipts/OCR, reports, badges)
  even though most of those features' UI isn't built yet — see
  `docs/PROJECT_PLAN.md` §12 for what's real vs. scaffolded in this
  delivery.

Screens not yet built (shopping lists, favorites, rewards leaderboard,
admin dashboard) are reachable in navigation as clearly labeled "coming
soon" screens, not faked with placeholder data.

## Getting started

```bash
npm install
cp .env.example .env   # fill in your Supabase project URL/anon key
npm start
```

### Backend setup (Supabase)

```bash
# Link to your Supabase project, then:
supabase db push          # applies supabase/migrations/*.sql
psql "$DATABASE_URL" -f supabase/seed.sql   # optional: sample data for local dev
npm run db:types          # regenerate src/types/database.ts after any schema change
```

The migrations enable PostGIS and pg_trgm, create every table with Row
Level Security policies, and set up the moderation/rewards/search RPCs the
app calls. They've been verified to apply cleanly against a real Postgres
+ PostGIS instance (see `.github/workflows/ci.yml`'s `database` job, which
runs them in CI on every push).

## Scripts

| Command | What it does |
|---|---|
| `npm start` | Start the Expo dev server |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Jest (unit + component tests) |
| `npm run db:types` | Regenerate `src/types/database.ts` from the linked Supabase project |

## Tech stack

React Native (Expo, TypeScript, NativeWind) · Supabase (Postgres, Auth,
Storage, Edge Functions, PostGIS) · React Navigation · TanStack Query +
Zustand · React Hook Form + Zod · Victory Native (Skia) for charts · EAS
Build for release.

Full rationale for each choice is in `docs/PROJECT_PLAN.md` §3.
