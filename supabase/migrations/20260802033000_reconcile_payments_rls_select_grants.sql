ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_anon_select_payments" ON public.payments;
CREATE POLICY "allow_anon_select_payments"
ON public.payments FOR SELECT
TO anon
USING (true);

DROP POLICY IF EXISTS "allow_authenticated_select_payments" ON public.payments;
CREATE POLICY "allow_authenticated_select_payments"
ON public.payments FOR SELECT
TO authenticated
USING (true);

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE public.payments TO anon;
GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE public.payments TO authenticated;
