CREATE TABLE IF NOT EXISTS public.payments (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  member_id uuid NOT NULL,
  amount numeric(10,2) NOT NULL,
  payment_date date NOT NULL,
  payment_method text NOT NULL,
  payment_status text DEFAULT 'Paid'::text NOT NULL,
  notes text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT payments_amount_check CHECK (amount >= 0::numeric),
  CONSTRAINT payments_payment_method_check CHECK (payment_method = ANY (ARRAY['Cash'::text, 'UPI'::text, 'Card'::text, 'Bank Transfer'::text])),
  CONSTRAINT payments_payment_status_check CHECK (payment_status = ANY (ARRAY['Paid'::text, 'Pending'::text])),
  CONSTRAINT payments_pkey PRIMARY KEY (id),
  CONSTRAINT payments_member_id_fkey FOREIGN KEY (member_id) REFERENCES public.members(id) ON DELETE CASCADE
);
