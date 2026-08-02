ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_anon_select_expenses" ON public.expenses;
CREATE POLICY "allow_anon_select_expenses"
ON public.expenses FOR SELECT
TO anon
USING (true);

DROP POLICY IF EXISTS "allow_authenticated_select_expenses" ON public.expenses;
CREATE POLICY "allow_authenticated_select_expenses"
ON public.expenses FOR SELECT
TO authenticated
USING (true);

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE public.expenses TO anon;
GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE public.expenses TO authenticated;
