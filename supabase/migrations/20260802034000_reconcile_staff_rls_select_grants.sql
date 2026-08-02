ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_anon_select_staff" ON public.staff;
CREATE POLICY "allow_anon_select_staff"
ON public.staff FOR SELECT
TO anon
USING (true);

DROP POLICY IF EXISTS "allow_authenticated_select_staff" ON public.staff;
CREATE POLICY "allow_authenticated_select_staff"
ON public.staff FOR SELECT
TO authenticated
USING (true);

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE public.staff TO anon;
GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE public.staff TO authenticated;
