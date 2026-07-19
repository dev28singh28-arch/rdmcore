/*
# Grant authenticated role access to attendance table

## Purpose
RLS policies alone are not sufficient — the role also needs table-level privileges.
The `authenticated` role represents signed-in Supabase users when they query via
the anon key with an active session JWT. Without this GRANT the RLS policies pass
but the role still can't access the table, returning a 403 "permission denied".

This matches the existing GRANT pattern already applied to `public.users` in
migration 20260716074401_grant_authenticated_users.sql.

## Changes
- GRANT SELECT, INSERT, UPDATE, DELETE on `public.attendance` TO `authenticated`.
- RLS policies remain unchanged and continue to enforce row-level access.
- No other table is touched.
*/

GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance TO authenticated;
