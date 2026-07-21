/*
# Fix infinite recursion in member_workout_assignments SELECT policy

1. Problem
   The existing SELECT policy "select_member_workout_assignments" had two
   branches OR'd together:
     a) member owns the row via members.user_id = auth.uid()
     b) trainer owns the referenced workout plan via workout_plans.trainer_id = auth.uid()
   Branch (b) queries workout_plans. workout_plans has its own SELECT policy
   "select_assigned_workout_plans" whose USING clause queries
   member_workout_assignments. Evaluating that policy re-enters the
   member_workout_assignments SELECT policy, which re-evaluates branch (b),
   producing unbounded recursion -> PostgreSQL error 42P17
   "infinite recursion detected in policy for relation
   member_workout_assignments".

2. Change
   Drop and recreate ONLY the SELECT policy on member_workout_assignments.
   The new policy keeps the member-ownership branch only:
     members.user_id = auth.uid() AND members.id = member_workout_assignments.member_id
   It no longer references workout_plans, breaking the mutual recursion with
   the workout_plans SELECT policy.

3. Security
   - RLS remains enabled on member_workout_assignments.
   - INSERT / UPDATE / DELETE policies are untouched.
   - The new SELECT policy is scoped TO authenticated and uses auth.uid().
   - A logged-in member can read only the assignment rows whose member row is
     linked to their auth account.

4. Non-goals
   - No schema changes (no new/removed columns, tables, or constraints).
   - No changes to workout_plans or workout_plan_exercises policies.
   - No changes to frontend, routing, or auth.

5. Important notes
   1) The previous trainer-read branch is removed from THIS policy. Trainer
      access to assignments is governed solely by the remaining
      INSERT/UPDATE/DELETE policies and by any other SELECT grants; if trainer
      read access is required it must be re-added in a way that does not
      recurse (out of scope for this fix).
   2) Policy is idempotent: DROP POLICY IF EXISTS before CREATE POLICY.
*/

DROP POLICY IF EXISTS "select_member_workout_assignments" ON member_workout_assignments;

CREATE POLICY "select_member_workout_assignments"
  ON member_workout_assignments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members m
      WHERE m.id = member_workout_assignments.member_id
        AND m.user_id = auth.uid()
    )
  );
