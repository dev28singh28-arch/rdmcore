/*
# Add check-out columns to attendance table

1. Purpose
- Adds nullable check-out columns to the `attendance` table to support
  future Check-In / Check-Out attendance tracking.
- A single daily attendance record is created at check-in (existing behavior)
  and later updated with check-out information when the member leaves.

2. Modified Tables
- `attendance`
  - `checked_out_at` (timestamptz, nullable) — timestamp when the member
    checked out. NULL means the member is still in the gym (has not checked out).
  - `check_out_date` (date, nullable) — calendar day of the check-out, derived
    from `checked_out_at`. Populated automatically by the updated trigger so
    the application update (checked_out_at only) stays unchanged.

3. Constraints / Indexes
- The existing `attendance_member_day_unique` constraint on (member_id, check_in_date)
  is preserved unchanged. It enforces one attendance record per member per
  calendar day, which already supports the check-in/check-out model: one row is
  inserted at check-in and the same row is updated with check-out data later.
  No constraint change is required.

4. Triggers
- The existing `attendance_set_check_in_date()` trigger function is replaced
  to ALSO set `check_out_date` from `checked_out_at` (cast to date in UTC)
  on INSERT/UPDATE, mirroring the existing `check_in_date` behavior.
- When `checked_out_at` is NULL, `check_out_date` is set to NULL.
- The existing `attendance_before_insert_update` trigger is dropped and
  recreated to use the updated function.

5. Security
- No RLS or policy changes. Existing policies remain intact.

6. Data Preservation
- Both new columns are nullable, so all existing attendance records are
  preserved with NULL check-out values (meaning no check-out was recorded).
- No existing data is modified or deleted.

7. Notes
- Idempotent: uses IF NOT EXISTS for column additions, DROP IF EXISTS for
  trigger/function replacement. Safe to re-run.
*/

-- 1. Add checked_out_at column (nullable)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'attendance'
      AND column_name = 'checked_out_at'
  ) THEN
    ALTER TABLE public.attendance ADD COLUMN checked_out_at timestamptz;
  END IF;
END $$;

-- 2. Add check_out_date column (nullable)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'attendance'
      AND column_name = 'check_out_date'
  ) THEN
    ALTER TABLE public.attendance ADD COLUMN check_out_date date;
  END IF;
END $$;

-- 3. Replace the trigger function to also populate check_out_date
DROP FUNCTION IF EXISTS public.attendance_set_check_in_date() CASCADE;

CREATE OR REPLACE FUNCTION public.attendance_set_check_in_date()
RETURNS trigger AS $$
BEGIN
  NEW.check_in_date := (NEW.checked_in_at AT TIME ZONE 'UTC')::date;
  IF NEW.checked_out_at IS NOT NULL THEN
    NEW.check_out_date := (NEW.checked_out_at AT TIME ZONE 'UTC')::date;
  ELSE
    NEW.check_out_date := NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4. Recreate the trigger with the updated function
DROP TRIGGER IF EXISTS attendance_before_insert_update ON public.attendance;
CREATE TRIGGER attendance_before_insert_update
  BEFORE INSERT OR UPDATE ON public.attendance
  FOR EACH ROW EXECUTE FUNCTION public.attendance_set_check_in_date();

-- 5. Add index on checked_out_at to support future check-out queries
CREATE INDEX IF NOT EXISTS attendance_checked_out_at_idx
  ON public.attendance (checked_out_at);
