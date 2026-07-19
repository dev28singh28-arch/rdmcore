/*
# Grant service_role access to staff table

## Purpose
The `create-seed-user` edge function uses the service role to insert staff rows
into `public.staff` after creating the auth user and profile row. The existing
RLS policies only allow `authenticated` users to manage staff. The service role
bypasses RLS by default in Supabase, but the table needs an explicit GRANT for
the `service_role` to insert.

## Changes
- GRANT INSERT, SELECT, UPDATE, DELETE on `public.staff` TO `service_role`.
- This does NOT change RLS policies — the service_role bypasses RLS by design.
- This only grants table-level privileges which are required even when RLS is
  bypassed.

## Notes
1. The service_role is a privileged role used only server-side (edge functions,
   migrations). It is never exposed to the client.
2. This grant allows the seed-user edge function to insert staff rows on
   behalf of newly created auth users.
*/

GRANT INSERT, SELECT, UPDATE, DELETE ON public.staff TO service_role;
