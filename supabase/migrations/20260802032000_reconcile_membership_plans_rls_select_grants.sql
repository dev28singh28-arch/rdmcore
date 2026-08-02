ALTER TABLE public.membership_plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_anon_select_membership_plans" ON public.membership_plans;
CREATE POLICY "allow_anon_select_membership_plans"
ON public.membership_plans FOR SELECT
TO anon
USING (true);

DROP POLICY IF EXISTS "allow_authenticated_select_membership_plans" ON public.membership_plans;
CREATE POLICY "allow_authenticated_select_membership_plans"
ON public.membership_plans FOR SELECT
TO authenticated
USING (true);

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE public.membership_plans TO anon;
GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE public.membership_plans TO authenticated;
