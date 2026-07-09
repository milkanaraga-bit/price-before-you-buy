-- Extensions used across the schema:
--   pgcrypto  -> extensions.gen_random_uuid() for all primary keys
--   postgis   -> geography(Point) column + GIST index for "nearby branches"
--   pg_trgm   -> trigram index to support fast ILIKE / fuzzy product search
--
-- Supabase-hosted projects already have an `extensions` schema; this
-- create is here so migrations also run cleanly against a bare local
-- Postgres (e.g. `supabase start` / CI) that doesn't have it yet.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists postgis with schema extensions;
create extension if not exists pg_trgm with schema extensions;
