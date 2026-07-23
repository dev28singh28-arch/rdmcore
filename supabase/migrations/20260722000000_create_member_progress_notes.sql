/*
# Create member_progress_notes table

## Purpose
Stores per-member progress notes written by trainers. Each note records a date
and free-text progress observation for a member assigned to the trainer. This
backs the Trainer Progress Notes page.

## New Tables
- `member_progress_notes`
  - `id` (uuid, primary key, default gen_random_uuid())
  - `member_id` (uuid, not null, references public.members(id) ON DELETE CASCADE)
  - `trainer_id` (uuid, not null, references public.staff(id) ON DELETE CASCADE)
  - `progress_date` (date, not null) — the date the progress observation applies to.
  - `note` (text, not null) — the free-text progress note.
  - `created_at` (timestamptz, not null, default now())
  - `updated_at` (timestamptz, not null, default now())

## Indexes
- Index on `member_id` to support per-member note lookups.
- Index on `trainer_id` to support per-trainer note lookups.
- Index on `progress_date` descending to support newest-first listing.

## updated_at trigger
- A BEFORE UPDATE trigger sets `updated_at = now()` on every row update so the
  application never has to pass it explicitly.

## Security
- Row Level Security ENABLED on `member_progress_notes`.
- Trainers can view, insert, update and delete only notes for members assigned
  to them. Assignment is verified by joining to `members` and checking
  `members.trainer_id = auth.uid()`. The note's `trainer_id` must also equal
  `auth.uid()`.
- Owner has full access via the existing `is_staff()` helper (which covers
  owner + receptionist roles). This is additive and does not modify `is_staff()`
  or any existing policy on any other table.
- 4 policies (select/insert/update/delete), all `TO authenticated`.
- `auth.uid()` is used for all ownership checks (never current_user).
- No existing RLS policies are modified. No existing tables are modified.

## Notes
1. `staff.id` is the same UUID as the trainer's `auth.users.id` (per existing
   create-seed-user edge function behavior), so `auth.uid() = staff.id` holds
   for trainer accounts. This is reused, not introduced, by these policies.
2. `members.trainer_id` holds the trainer's `auth.users.id`, so the assignment
   check `members.trainer_id = auth.uid()` identifies members assigned to the
   acting trainer.
3. Idempotent: uses IF NOT EXISTS and DROP POLICY IF EXISTS / DROP FUNCTION /
   DROP TRIGGER IF EXISTS so re-running is safe.
4. No existing data is modified or deleted.
*/

CREATE TABLE IF NOT EXISTS public.member_progress_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  trainer_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  progress_date date NOT NULL,
  note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.member_progress_notes ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS member_progress_notes_member_id_idx
  ON public.member_progress_notes (member_id);

CREATE INDEX IF NOT EXISTS member_progress_notes_trainer_id_idx
  ON public.member_progress_notes (trainer_id);

CREATE INDEX IF NOT EXISTS member_progress_notes_progress_date_idx
  ON public.member_progress_notes (progress_date DESC);

-- updated_at auto-maintenance trigger
DROP FUNCTION IF EXISTS public.member_progress_notes_set_updated_at();
CREATE OR REPLACE FUNCTION public.member_progress_notes_set_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS member_progress_notes_before_update ON public.member_progress_notes;
CREATE TRIGGER member_progress_notes_before_update
  BEFORE UPDATE ON public.member_progress_notes
  FOR EACH ROW EXECUTE FUNCTION public.member_progress_notes_set_updated_at();

-- SELECT: trainers see notes for their assigned members; owner via is_staff()
DROP POLICY IF EXISTS "select_member_progress_notes" ON public.member_progress_notes;
CREATE POLICY "select_member_progress_notes"
  ON public.member_progress_notes FOR SELECT
  TO authenticated
  USING (
    is_staff()
    OR (
      trainer_id = auth.uid()
      AND EXISTS (
        SELECT 1 FROM public.members m
        WHERE m.id = member_progress_notes.member_id
          AND m.trainer_id = auth.uid()
      )
    )
  );

-- INSERT: trainers can add notes for their assigned members
DROP POLICY IF EXISTS "insert_member_progress_notes" ON public.member_progress_notes;
CREATE POLICY "insert_member_progress_notes"
  ON public.member_progress_notes FOR INSERT
  TO authenticated
  WITH CHECK (
    is_staff()
    OR (
      trainer_id = auth.uid()
      AND EXISTS (
        SELECT 1 FROM public.members m
        WHERE m.id = member_progress_notes.member_id
          AND m.trainer_id = auth.uid()
      )
    )
  );

-- UPDATE: trainers can edit their own notes for assigned members
DROP POLICY IF EXISTS "update_member_progress_notes" ON public.member_progress_notes;
CREATE POLICY "update_member_progress_notes"
  ON public.member_progress_notes FOR UPDATE
  TO authenticated
  USING (
    is_staff()
    OR (
      trainer_id = auth.uid()
      AND EXISTS (
        SELECT 1 FROM public.members m
        WHERE m.id = member_progress_notes.member_id
          AND m.trainer_id = auth.uid()
      )
    )
  )
  WITH CHECK (
    is_staff()
    OR (
      trainer_id = auth.uid()
      AND EXISTS (
        SELECT 1 FROM public.members m
        WHERE m.id = member_progress_notes.member_id
          AND m.trainer_id = auth.uid()
      )
    )
  );

-- DELETE: trainers can delete their own notes for assigned members
DROP POLICY IF EXISTS "delete_member_progress_notes" ON public.member_progress_notes;
CREATE POLICY "delete_member_progress_notes"
  ON public.member_progress_notes FOR DELETE
  TO authenticated
  USING (
    is_staff()
    OR (
      trainer_id = auth.uid()
      AND EXISTS (
        SELECT 1 FROM public.members m
        WHERE m.id = member_progress_notes.member_id
          AND m.trainer_id = auth.uid()
      )
    )
  );
