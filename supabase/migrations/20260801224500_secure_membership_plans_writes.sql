/*
# Secure membership_plans write policies for owners only

- Drop existing anon/authenticated write policies:
  - allow_anon_insert_membership_plans
  - allow_authenticated_insert_membership_plans
  - allow_anon_update_membership_plans
  - allow_authenticated_update_membership_plans
  - allow_anon_delete_membership_plans
  - allow_authenticated_delete_membership_plans
- Create secure owner-only policies:
  - insert_membership_plans
  - update_membership_plans
  - delete_membership_plans
- Uses public.users where id = auth.uid() and role = 'owner'.
- SELECT policies remain untouched.
*/

DROP POLICY IF EXISTS "allow_anon_insert_membership_plans" ON public.membership_plans;
DROP POLICY IF EXISTS "allow_authenticated_insert_membership_plans" ON public.membership_plans;
DROP POLICY IF EXISTS "allow_anon_update_membership_plans" ON public.membership_plans;
DROP POLICY IF EXISTS "allow_authenticated_update_membership_plans" ON public.membership_plans;
DROP POLICY IF EXISTS "allow_anon_delete_membership_plans" ON public.membership_plans;
DROP POLICY IF EXISTS "allow_authenticated_delete_membership_plans" ON public.membership_plans;

CREATE POLICY "insert_membership_plans"
ON public.membership_plans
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

CREATE POLICY "update_membership_plans"
ON public.membership_plans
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

CREATE POLICY "delete_membership_plans"
ON public.membership_plans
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