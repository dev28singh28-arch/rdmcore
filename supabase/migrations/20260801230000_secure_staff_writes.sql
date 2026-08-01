/*
# Secure staff write policies

- Drop existing anon/authenticated write policies:
  - allow_anon_insert_staff
  - allow_authenticated_insert_staff
  - allow_anon_update_staff
  - allow_authenticated_update_staff
  - allow_anon_delete_staff
  - allow_authenticated_delete_staff
- Create secure policies:
  - INSERT: Owner only (role = 'owner' in public.users)
  - UPDATE: Owner or self-update where staff.id = auth.uid()
  - DELETE: Owner only (role = 'owner' in public.users)
- SELECT policies remain untouched.
*/

DROP POLICY IF EXISTS "allow_anon_insert_staff" ON public.staff;
DROP POLICY IF EXISTS "allow_authenticated_insert_staff" ON public.staff;
DROP POLICY IF EXISTS "allow_anon_update_staff" ON public.staff;
DROP POLICY IF EXISTS "allow_authenticated_update_staff" ON public.staff;
DROP POLICY IF EXISTS "allow_anon_delete_staff" ON public.staff;
DROP POLICY IF EXISTS "allow_authenticated_delete_staff" ON public.staff;

CREATE POLICY "insert_staff"
  ON public.staff FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE id = auth.uid()
        AND role = 'owner'
    )
  );

CREATE POLICY "update_staff"
  ON public.staff FOR UPDATE
  TO authenticated
  USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.users
      WHERE id = auth.uid()
        AND role = 'owner'
    )
  )
  WITH CHECK (
    id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.users
      WHERE id = auth.uid()
        AND role = 'owner'
    )
  );

CREATE POLICY "delete_staff"
  ON public.staff FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE id = auth.uid()
        AND role = 'owner'
    )
  );