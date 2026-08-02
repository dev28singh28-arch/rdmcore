DROP POLICY IF EXISTS "select_own_profile" ON public.users;
CREATE POLICY "select_own_profile"
ON public.users FOR SELECT
TO authenticated
USING (
  auth.uid() = id
  OR public.is_staff()
);
