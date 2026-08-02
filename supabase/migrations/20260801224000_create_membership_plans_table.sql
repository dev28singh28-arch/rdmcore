CREATE TABLE IF NOT EXISTS public.membership_plans (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  plan_name text NOT NULL,
  duration text NOT NULL,
  duration_days integer NOT NULL,
  price numeric(10,2) NOT NULL,
  description text,
  status text DEFAULT 'Active'::text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT membership_plans_duration_check CHECK (duration = ANY (ARRAY['Trial'::text, 'Monthly'::text, 'Quarterly'::text, 'Half Yearly'::text, 'Yearly'::text])),
  CONSTRAINT membership_plans_duration_days_check CHECK (duration_days > 0),
  CONSTRAINT membership_plans_price_check CHECK (price >= 0::numeric),
  CONSTRAINT membership_plans_status_check CHECK (status = ANY (ARRAY['Active'::text, 'Inactive'::text])),
  CONSTRAINT membership_plans_pkey PRIMARY KEY (id)
);
