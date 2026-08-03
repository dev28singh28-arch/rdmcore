/*
Phase 1: Additive multi-gym foundation + safe backfill.
- Creates public.gyms
- Adds nullable gym_id to existing tables (if they exist)
- Backfills only NULL gym_id rows with deterministic default gym
- Adds gym_id indexes
- Adds FK constraints to public.gyms(id) with default NO ACTION behavior
*/

CREATE TABLE IF NOT EXISTS public.gyms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'gyms_status_check'
      AND conrelid = 'public.gyms'::regclass
  ) THEN
    ALTER TABLE public.gyms
      ADD CONSTRAINT gyms_status_check
      CHECK (status IN ('active', 'suspended', 'inactive'));
  END IF;
END $$;

INSERT INTO public.gyms (name, slug, status)
VALUES ('RDM Core Default Gym', 'rdm-core-default', 'active')
ON CONFLICT (slug) DO NOTHING;

DO $$
DECLARE
  v_default_gym_id uuid;
BEGIN
  SELECT id INTO v_default_gym_id
  FROM public.gyms
  WHERE slug = 'rdm-core-default'
  LIMIT 1;

  IF v_default_gym_id IS NULL THEN
    RAISE EXCEPTION 'Default gym row not found for slug: rdm-core-default';
  END IF;

  -- users
  IF to_regclass('public.users') IS NOT NULL THEN
    ALTER TABLE public.users ADD COLUMN IF NOT EXISTS gym_id uuid;
    UPDATE public.users SET gym_id = v_default_gym_id WHERE gym_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_users_gym_id ON public.users USING btree (gym_id);

    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'users_gym_id_fkey'
        AND conrelid = 'public.users'::regclass
    ) THEN
      ALTER TABLE public.users
        ADD CONSTRAINT users_gym_id_fkey
        FOREIGN KEY (gym_id) REFERENCES public.gyms(id);
    END IF;
  END IF;

  -- staff
  IF to_regclass('public.staff') IS NOT NULL THEN
    ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS gym_id uuid;
    UPDATE public.staff SET gym_id = v_default_gym_id WHERE gym_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_staff_gym_id ON public.staff USING btree (gym_id);

    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'staff_gym_id_fkey'
        AND conrelid = 'public.staff'::regclass
    ) THEN
      ALTER TABLE public.staff
        ADD CONSTRAINT staff_gym_id_fkey
        FOREIGN KEY (gym_id) REFERENCES public.gyms(id);
    END IF;
  END IF;

  -- members
  IF to_regclass('public.members') IS NOT NULL THEN
    ALTER TABLE public.members ADD COLUMN IF NOT EXISTS gym_id uuid;
    UPDATE public.members SET gym_id = v_default_gym_id WHERE gym_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_members_gym_id ON public.members USING btree (gym_id);

    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'members_gym_id_fkey'
        AND conrelid = 'public.members'::regclass
    ) THEN
      ALTER TABLE public.members
        ADD CONSTRAINT members_gym_id_fkey
        FOREIGN KEY (gym_id) REFERENCES public.gyms(id);
    END IF;
  END IF;

  -- attendance
  IF to_regclass('public.attendance') IS NOT NULL THEN
    ALTER TABLE public.attendance ADD COLUMN IF NOT EXISTS gym_id uuid;
    UPDATE public.attendance SET gym_id = v_default_gym_id WHERE gym_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_attendance_gym_id ON public.attendance USING btree (gym_id);

    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'attendance_gym_id_fkey'
        AND conrelid = 'public.attendance'::regclass
    ) THEN
      ALTER TABLE public.attendance
        ADD CONSTRAINT attendance_gym_id_fkey
        FOREIGN KEY (gym_id) REFERENCES public.gyms(id);
    END IF;
  END IF;

  -- membership_plans
  IF to_regclass('public.membership_plans') IS NOT NULL THEN
    ALTER TABLE public.membership_plans ADD COLUMN IF NOT EXISTS gym_id uuid;
    UPDATE public.membership_plans SET gym_id = v_default_gym_id WHERE gym_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_membership_plans_gym_id ON public.membership_plans USING btree (gym_id);

    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'membership_plans_gym_id_fkey'
        AND conrelid = 'public.membership_plans'::regclass
    ) THEN
      ALTER TABLE public.membership_plans
        ADD CONSTRAINT membership_plans_gym_id_fkey
        FOREIGN KEY (gym_id) REFERENCES public.gyms(id);
    END IF;
  END IF;

  -- payments
  IF to_regclass('public.payments') IS NOT NULL THEN
    ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS gym_id uuid;
    UPDATE public.payments SET gym_id = v_default_gym_id WHERE gym_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_payments_gym_id ON public.payments USING btree (gym_id);

    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'payments_gym_id_fkey'
        AND conrelid = 'public.payments'::regclass
    ) THEN
      ALTER TABLE public.payments
        ADD CONSTRAINT payments_gym_id_fkey
        FOREIGN KEY (gym_id) REFERENCES public.gyms(id);
    END IF;
  END IF;

  -- expenses
  IF to_regclass('public.expenses') IS NOT NULL THEN
    ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS gym_id uuid;
    UPDATE public.expenses SET gym_id = v_default_gym_id WHERE gym_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_expenses_gym_id ON public.expenses USING btree (gym_id);

    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'expenses_gym_id_fkey'
        AND conrelid = 'public.expenses'::regclass
    ) THEN
      ALTER TABLE public.expenses
        ADD CONSTRAINT expenses_gym_id_fkey
        FOREIGN KEY (gym_id) REFERENCES public.gyms(id);
    END IF;
  END IF;

  -- workout_plans
  IF to_regclass('public.workout_plans') IS NOT NULL THEN
    ALTER TABLE public.workout_plans ADD COLUMN IF NOT EXISTS gym_id uuid;
    UPDATE public.workout_plans SET gym_id = v_default_gym_id WHERE gym_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_workout_plans_gym_id ON public.workout_plans USING btree (gym_id);

    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'workout_plans_gym_id_fkey'
        AND conrelid = 'public.workout_plans'::regclass
    ) THEN
      ALTER TABLE public.workout_plans
        ADD CONSTRAINT workout_plans_gym_id_fkey
        FOREIGN KEY (gym_id) REFERENCES public.gyms(id);
    END IF;
  END IF;

  -- workout_plan_exercises
  IF to_regclass('public.workout_plan_exercises') IS NOT NULL THEN
    ALTER TABLE public.workout_plan_exercises ADD COLUMN IF NOT EXISTS gym_id uuid;
    UPDATE public.workout_plan_exercises SET gym_id = v_default_gym_id WHERE gym_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_workout_plan_exercises_gym_id ON public.workout_plan_exercises USING btree (gym_id);

    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'workout_plan_exercises_gym_id_fkey'
        AND conrelid = 'public.workout_plan_exercises'::regclass
    ) THEN
      ALTER TABLE public.workout_plan_exercises
        ADD CONSTRAINT workout_plan_exercises_gym_id_fkey
        FOREIGN KEY (gym_id) REFERENCES public.gyms(id);
    END IF;
  END IF;

  -- member_workout_assignments
  IF to_regclass('public.member_workout_assignments') IS NOT NULL THEN
    ALTER TABLE public.member_workout_assignments ADD COLUMN IF NOT EXISTS gym_id uuid;
    UPDATE public.member_workout_assignments SET gym_id = v_default_gym_id WHERE gym_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_member_workout_assignments_gym_id ON public.member_workout_assignments USING btree (gym_id);

    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'member_workout_assignments_gym_id_fkey'
        AND conrelid = 'public.member_workout_assignments'::regclass
    ) THEN
      ALTER TABLE public.member_workout_assignments
        ADD CONSTRAINT member_workout_assignments_gym_id_fkey
        FOREIGN KEY (gym_id) REFERENCES public.gyms(id);
    END IF;
  END IF;

  -- member_progress_notes
  IF to_regclass('public.member_progress_notes') IS NOT NULL THEN
    ALTER TABLE public.member_progress_notes ADD COLUMN IF NOT EXISTS gym_id uuid;
    UPDATE public.member_progress_notes SET gym_id = v_default_gym_id WHERE gym_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_member_progress_notes_gym_id ON public.member_progress_notes USING btree (gym_id);

    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'member_progress_notes_gym_id_fkey'
        AND conrelid = 'public.member_progress_notes'::regclass
    ) THEN
      ALTER TABLE public.member_progress_notes
        ADD CONSTRAINT member_progress_notes_gym_id_fkey
        FOREIGN KEY (gym_id) REFERENCES public.gyms(id);
    END IF;
  END IF;
END $$;
