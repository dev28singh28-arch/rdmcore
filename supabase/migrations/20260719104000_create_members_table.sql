CREATE TABLE IF NOT EXISTS public.members (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid,
  membership_plan text NOT NULL,
  joining_date date NOT NULL,
  expiry_date date NOT NULL,
  emergency_contact text,
  address text,
  notes text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  full_name text,
  phone text,
  email text,
  status text DEFAULT 'active'::text,
  CONSTRAINT members_pkey PRIMARY KEY (id),
  CONSTRAINT members_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_members_user_id ON public.members USING btree (user_id);

ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
