/*
# Add trainer_id to members table

1. Purpose
- Lays the database foundation for Trainer-Member assignment.
- A member may optionally be assigned to a single trainer (staff member
  with role = 'Trainer').
- Existing members remain valid: trainer_id defaults to NULL (unassigned).

2. Schema Changes
- `members.trainer_id` (uuid, nullable) — new column.
- Foreign key: `members.trainer_id` -> `staff.id`, ON DELETE SET NULL.
  If a trainer staff record is deleted, the member remains but the
  assignment is cleared (trainer_id set to NULL).

3. What is NOT changed
- No other tables modified.
- No columns removed or renamed.
- No junction table created.
- No authentication schema changes.
- No RLS policy changes: the new column is covered by existing member
  policies (they already govern row-level access to `members`); adding a
  nullable column does not require new policies.

4. Important Notes
1) The column is nullable so all existing member rows remain valid.
2) The FK uses ON DELETE SET NULL to avoid losing member data if a
   trainer is removed from staff.
3) This migration only prepares the schema; no application logic is
   added here.
*/

ALTER TABLE members
  ADD COLUMN IF NOT EXISTS trainer_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'members_trainer_id_fkey'
      AND conrelid = 'members'::regclass
  ) THEN
    ALTER TABLE members
      ADD CONSTRAINT members_trainer_id_fkey
      FOREIGN KEY (trainer_id) REFERENCES staff(id)
      ON DELETE SET NULL;
  END IF;
END $$;
