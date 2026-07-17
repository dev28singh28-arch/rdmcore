/*
# Grant authenticated role access to users table

## Purpose
RLS policies alone are not sufficient — the role also needs table-level privileges.
The `authenticated` role represents signed-in Supabase users when they query via
the anon key with an active session JWT. Without this GRANT the RLS policies pass
but the role still can't access the table, returning a 403 "permission denied".

## Changes
- GRANT SELECT, INSERT, UPDATE, DELETE on `public.users` TO `authenticated`.
- RLS policies remain unchanged and continue to enforce row-level ownership.
*/

GRANT SELECT, INSERT, UPDATE, DELETE ON public.users TO authenticated;
