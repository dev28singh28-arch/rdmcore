/*
# Restrict member_workout_assignments writes to trainers only

Remove members.user_id = auth.uid() from INSERT/UPDATE/DELETE.
Writers must be the member's trainer: members.trainer_id = auth.uid().
SELECT policy untouched. No workout_plans / self references.
Idempotent: DROP IF EXISTS before CREATE.
*/

DROP POLICY IF EXISTS "insert_member_workout_assignments" ON member_workout_assignments;
CREATE POLICY "insert_member_workout_assignments"
  ON member_workout_assignments FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members m
      WHERE m.id = member_workout_assignments.member_id
        AND m.trainer_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "update_member_workout_assignments" ON member_workout_assignments;
CREATE POLICY "update_member_workout_assignments"
  ON member_workout_assignments FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members m
      WHERE m.id = member_workout_assignments.member_id
        AND m.trainer_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members m
      WHERE m.id = member_workout_assignments.member_id
        AND m.trainer_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "delete_member_workout_assignments" ON member_workout_assignments;
CREATE POLICY "delete_member_workout_assignments"
  ON member_workout_assignments FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members m
      WHERE m.id = member_workout_assignments.member_id
        AND m.trainer_id = auth.uid()
    )
  );
