CREATE TABLE IF NOT EXISTS public.expenses (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  title text NOT NULL,
  category text NOT NULL,
  amount numeric(10,2) NOT NULL,
  expense_date date NOT NULL,
  payment_method text NOT NULL,
  notes text,
  status text DEFAULT 'Paid'::text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT expenses_amount_check CHECK (amount >= 0::numeric),
  CONSTRAINT expenses_category_check CHECK (category = ANY (ARRAY['Rent'::text, 'Salary'::text, 'Equipment'::text, 'Electricity'::text, 'Water'::text, 'Internet'::text, 'Maintenance'::text, 'Miscellaneous'::text])),
  CONSTRAINT expenses_payment_method_check CHECK (payment_method = ANY (ARRAY['Cash'::text, 'UPI'::text, 'Card'::text, 'Bank Transfer'::text])),
  CONSTRAINT expenses_status_check CHECK (status = ANY (ARRAY['Paid'::text, 'Pending'::text])),
  CONSTRAINT expenses_pkey PRIMARY KEY (id)
);
