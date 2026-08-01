/*
# Pin search_path on trigger functions (resolve "Function Search Path Mutable" warnings)

## Purpose
The Supabase database linter flags functions whose `search_path` is not pinned
as "Function Search Path Mutable". This is a defense-in-depth security warning:
an unpinned `search_path` allows unqualified object names inside the function
body to be resolved against a caller-controlled schema, which is a known
search-path hijacking vector.

This migration pins `search_path = public` on the two user-owned trigger
functions that were flagged, without changing their logic in any way.

## Functions updated (CREATE OR REPLACE — no DROP, no trigger changes)
1. `public.attendance_set_check_in_date()`
   - Trigger function on `public.attendance` (BEFORE INSERT OR UPDATE).
   - Sets `check_in_date` (and `check_out_date` when applicable) from the
     `checked_in_at` / `checked_out_at` timestamps.
   - Body is byte-for-byte identical to the current definition. Only the
     `SET search_path = public` clause is added to the signature.

2. `public.member_progress_notes_set_updated_at()`
   - Trigger function on `public.member_progress_notes` (BEFORE UPDATE).
   - Sets `NEW.updated_at := now()`.
   - Body is byte-for-byte identical to the current definition. Only the
     `SET search_path = public` clause is added to the signature.

## What is NOT changed
- No `DROP FUNCTION` — `CREATE OR REPLACE` preserves the function OID so
  existing triggers remain attached.
- No `DROP TRIGGER` / `CREATE TRIGGER` — triggers stay bound.
- No function logic changes — only the `SET search_path` clause is added.
- No table, column, index, RLS policy, or data changes.
- The `graphql_public.graphql` function (managed by the `pg_graphql`
  extension) is intentionally NOT touched. It is extension-managed and any
  change would be reverted on extension upgrade.

## Security
- `search_path = public` prevents caller-controlled schema resolution inside
  the function bodies, resolving the "Function Search Path Mutable" linter
  warning for both user-owned functions.

## Important notes
1. Both functions reference only `NEW`, built-in operators (`AT TIME ZONE`,
   `::date`, `now()`), all of which resolve from `pg_catalog` regardless of
   `search_path`. Behavior is unchanged.
2. `CREATE OR REPLACE` keeps the same OID, so the existing triggers
   (`attendance_before_insert_update`, `member_progress_notes_before_update`)
   continue to fire the same functions with no re-association needed.
3. This migration is idempotent: re-running it re-replaces the functions to
   the same definition.
*/

-- 1. attendance_set_check_in_date: pin search_path, body unchanged
CREATE OR REPLACE FUNCTION public.attendance_set_check_in_date()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.check_in_date := (NEW.checked_in_at AT TIME ZONE 'UTC')::date;
  IF NEW.checked_out_at IS NOT NULL THEN
    NEW.check_out_date := (NEW.checked_out_at AT TIME ZONE 'UTC')::date;
  ELSE
    NEW.check_out_date := NULL;
  END IF;
  RETURN NEW;
END;
$$;

-- 2. member_progress_notes_set_updated_at: pin search_path, body unchanged
CREATE OR REPLACE FUNCTION public.member_progress_notes_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
