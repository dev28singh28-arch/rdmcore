/*
# Secure expenses write policies for owners only

- Drop existing permissive write policies.
- Keep SELECT policies unchanged.
- Allow only authenticated owners to INSERT, UPDATE and DELETE.
*/

DROP POLICY IF EXISTS "allow_anon_insert_expenses" ON public.expenses;
DROP POLICY IF EXISTS "allow_authenticated_insert_expenses" ON public.expenses;
DROP POLICY IF EXISTS "allow_anon_update_expenses" ON public.expenses;
DROP POLICY IF EXISTS "allow_authenticated_update_expenses" ON public.expenses;
DROP POLICY IF EXISTS "allow_anon_delete_expenses" ON public.expenses;
DROP POLICY IF EXISTS "allow_authenticated_delete_expenses" ON public.expenses;

CREATE POLICY "insert_expenses"
ON public.expenses
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.users
    WHERE id = auth.uid()
      AND role = 'owner'
  )
);

CREATE POLICY "update_expenses"
ON public.expenses
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.users
    WHERE id = auth.uid()
      AND role = 'owner'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.users
    WHERE id = auth.uid()
      AND role = 'owner'
  )
);

CREATE POLICY "delete_expenses"
ON public.expenses
FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.users
    WHERE id = auth.uid()
      AND role = 'owner'
  )
);