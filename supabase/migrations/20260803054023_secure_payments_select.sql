DROP POLICY IF EXISTS "allow_anon_select_payments" ON public.payments;
DROP POLICY IF EXISTS "allow_authenticated_select_payments" ON public.payments;

CREATE POLICY "select_payments"
	ON public.payments
	FOR SELECT
	TO authenticated
	USING (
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
