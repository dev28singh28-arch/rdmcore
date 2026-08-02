DROP POLICY IF EXISTS "insert_members" ON public.members;
CREATE POLICY "insert_members"
ON public.members FOR INSERT
TO authenticated
WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "update_members" ON public.members;
CREATE POLICY "update_members"
ON public.members FOR UPDATE
TO authenticated
USING (public.is_staff())
WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "delete_members" ON public.members;
CREATE POLICY "delete_members"
ON public.members FOR DELETE
TO authenticated
USING (public.is_staff());
