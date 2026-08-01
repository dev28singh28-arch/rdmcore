/*
# Secure payments write policies

- Drop all existing permissive anon/authenticated write policies.
- INSERT:
  - Owner or receptionist
  - Member creating payment only for their own member record
- UPDATE and DELETE:
  - Owner or receptionist only
- SELECT policies remain untouched.
*/

DROP POLICY IF EXISTS "allow_anon_insert_payments" ON public.payments;
DROP POLICY IF EXISTS "allow_authenticated_insert_payments" ON public.payments;

DROP POLICY IF EXISTS "allow_anon_update_payments" ON public.payments;
DROP POLICY IF EXISTS "allow_authenticated_update_payments" ON public.payments;

DROP POLICY IF EXISTS "allow_anon_delete_payments" ON public.payments;
DROP POLICY IF EXISTS "allow_authenticated_delete_payments" ON public.payments;

CREATE POLICY "insert_payments"
  ON public.payments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.users
      WHERE id = auth.uid()
        AND role IN ('owner', 'receptionist')
    )
    OR
    EXISTS (
      SELECT 1
      FROM public.members AS m
      WHERE m.id = payments.member_id
        AND m.user_id = auth.uid()
    )
  );

CREATE POLICY "update_payments"
  ON public.payments
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.users
      WHERE id = auth.uid()
        AND role IN ('owner', 'receptionist')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.users
      WHERE id = auth.uid()
        AND role IN ('owner', 'receptionist')
    )
  );

CREATE POLICY "delete_payments"
  ON public.payments
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.users
      WHERE id = auth.uid()
        AND role IN ('owner', 'receptionist')
    )
  );