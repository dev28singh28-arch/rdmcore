CREATE TABLE IF NOT EXISTS public.staff (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  full_name text NOT NULL,
  phone text NOT NULL,
  email text NOT NULL,
  gender text NOT NULL,
  date_of_birth date,
  joining_date date NOT NULL,
  role text DEFAULT 'Trainer'::text NOT NULL,
  salary numeric(10,2),
  address text,
  emergency_contact text,
  status text DEFAULT 'Active'::text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT staff_gender_check CHECK (gender = ANY (ARRAY['Male'::text, 'Female'::text, 'Other'::text, 'Prefer not to say'::text])),
  CONSTRAINT staff_role_check CHECK (role = ANY (ARRAY['Trainer'::text, 'Receptionist'::text, 'Owner'::text])),
  CONSTRAINT staff_status_check CHECK (status = ANY (ARRAY['Active'::text, 'Inactive'::text])),
  CONSTRAINT staff_pkey PRIMARY KEY (id),
  CONSTRAINT staff_email_key UNIQUE (email)
);

ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
