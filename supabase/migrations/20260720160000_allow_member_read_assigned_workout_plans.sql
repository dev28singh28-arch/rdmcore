-- Allow members to read ONLY the workout plan assigned to them.
-- Existing trainer SELECT policy (select_own_workout_plans: trainer_id = auth.uid())
-- remains untouched; permissive policies are OR'd together by Postgres.
CREATE POLICY "select_assigned_workout_plans"
  ON workout_plans
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM member_workout_assignments a
      JOIN members m ON m.id = a.member_id
      WHERE a.workout_plan_id = workout_plans.id
        AND m.user_id = auth.uid()
    )
  );

-- Allow members to read ONLY the exercises of the workout plan assigned to them.
-- Existing trainer SELECT policy (select_own_workout_plan_exercises) remains untouched.
CREATE POLICY "select_assigned_workout_plan_exercises"
  ON workout_plan_exercises
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM member_workout_assignments a
      JOIN members m ON m.id = a.member_id
      WHERE a.workout_plan_id = workout_plan_exercises.workout_plan_id
        AND m.user_id = auth.uid()
    )
  );
