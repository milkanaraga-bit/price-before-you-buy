-- Shared trigger helper: keeps `updated_at` accurate on every UPDATE without
-- repeating the same trigger body on every table.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

comment on function public.set_updated_at() is
  'Generic BEFORE UPDATE trigger: stamps updated_at = now() on every row change.';

-- Returns true if the calling JWT belongs to a profile with role = 'admin'.
-- Centralizing this avoids repeating the same subquery in every admin-only
-- RLS policy, and makes it a single place to change if the role model grows
-- (e.g. adding 'moderator') later.
-- LANGUAGE plpgsql (not sql): a LANGUAGE SQL function body is parsed
-- against the catalog at CREATE FUNCTION time, which would fail here since
-- public.profiles doesn't exist until a later migration. plpgsql defers
-- name resolution to first call, so this can be defined before its
-- dependency and still work once profiles exists.
create or replace function public.is_admin()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
end;
$$;

comment on function public.is_admin() is
  'True if auth.uid() is a profile with role = admin. Used in RLS policies for admin-only writes.';
