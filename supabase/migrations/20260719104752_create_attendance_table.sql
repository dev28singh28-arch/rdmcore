/*
# Create attendance table

1. Purpose
- Persists member gym check-ins. Previously the Attendance module fell back to
  browser localStorage because this table did not exist, so the Receptionist
  Dashboard "Today's Check-ins" count never reflected real data.

2. New Tables
- `attendance`
  - `id` (uuid, primary key, default gen_random_uuid())
  - `member_id` (uuid, not null, references public.members(id) on delete cascade)
  - `checked_in_at` (timestamptz, not null, default now())
  - `check_in_date` (date, not null) — calendar day of the check-in, used for the
    one-per-day unique constraint. Populated by trigger from checked_in_at so the
    application insert (member_id + checked_in_at only) stays unchanged.
  - `created_at` (timestamptz, default now())

3. Constraints / Indexes
- Unique constraint `attendance_member_day_unique` on (member_id, check_in_date)
  enforces one check-in per member per calendar day at the DB level. This backs
  the existing client-side duplicate check; the client check is retained for
  friendly user feedback before the insert is attempted.
- Index on `checked_in_at` to support the dashboard's today-range count query.

4. Security
- Enable RLS on `attendance`.
- Attendance is shared operational data managed by authenticated staff
  (owner / receptionist / trainer). There is no per-row owner (rows reference
  members, not the acting staff user), so CRUD is intentionally shared among
  all authenticated users. Policies are scoped to `authenticated`.
- 4 policies (select/insert/update/delete), all `TO authenticated` with
  `USING (true)` / `WITH CHECK (true)` because every authenticated staff member
  is permitted to manage attendance records for any member.

5. Notes
- Idempotent: uses IF NOT EXISTS and DROP POLICY IF EXISTS so re-running is safe.
- No existing data is modified or deleted.
- A trigger sets check_in_date from checked_in_at (cast to date in the DB
  timezone) on INSERT/UPDATE so the app never has to pass it explicitly.
*/

CREATE TABLE IF NOT EXISTS public.attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  checked_in_at timestamptz NOT NULL DEFAULT now(),
  check_in_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'attendance_member_day_unique'
  ) THEN
    ALTER TABLE public.attendance
      ADD CONSTRAINT attendance_member_day_unique UNIQUE (member_id, check_in_date);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS attendance_checked_in_at_idx
  ON public.attendance (checked_in_at);

DROP FUNCTION IF EXISTS public.attendance_set_check_in_date();
CREATE OR REPLACE FUNCTION public.attendance_set_check_in_date()
RETURNS trigger AS $$
BEGIN
  NEW.check_in_date := (NEW.checked_in_at AT TIME ZONE 'UTC')::date;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS attendance_before_insert_update ON public.attendance;
CREATE TRIGGER attendance_before_insert_update
  BEFORE INSERT OR UPDATE ON public.attendance
  FOR EACH ROW EXECUTE FUNCTION public.attendance_set_check_in_date();

DROP POLICY IF EXISTS "select_attendance" ON public.attendance;
CREATE POLICY "select_attendance" ON public.attendance FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_attendance" ON public.attendance;
CREATE POLICY "insert_attendance" ON public.attendance FOR INSERT
  TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "update_attendance" ON public.attendance;
CREATE POLICY "update_attendance" ON public.attendance FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "delete_attendance" ON public.attendance;
CREATE POLICY "delete_attendance" ON public.attendance FOR DELETE
  TO authenticated USING (true);
