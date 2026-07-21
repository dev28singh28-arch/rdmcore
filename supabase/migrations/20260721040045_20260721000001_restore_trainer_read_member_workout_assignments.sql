/*
# Restore trainer-read on member_workout_assignments without recursion

1. Problem
   The previous fix (20260721000000_fix_member_workout_assignments_select_recursion)
   removed the trainer-read branch from the SELECT policy to break an infinite
   recursion (42P17). That broke trainer functionality: trainers could no
   longer read existing assignments, so the Trainer Portal showed assigned
   members as unassigned and the assign/update flow could not detect
   pre-existing rows.

   The original recursion was:
     member_workout_assignments SELECT (trainer branch)
       -> queries workout_plans
         -> workout_plans SELECT (select_assigned_workout_plans)
           -> queries member_workout_assignments
             -> member_workout_assignments SELECT (trainer branch) -> ... (infinite)

2. Root cause
   The trainer-read branch verified ownership via workout_plans.trainer_id,
   which required an EXISTS subquery on workout_plans. workout_plans has a
   member-side SELECT policy (select_assigned_workout_plans) that queries
   member_workout_assignments back, closing the recursive loop.

3. Fix
   Rewrite ONLY the SELECT policy on member_workout_assignments so the
   trainer-read check goes through members.trainer_id = auth.uid() instead
   of workout_plans.trainer_id. The members table:
     - has a SELECT policy that already grants trainers rows where
       trainer_id = auth.uid() (select_members), and
     - does NOT reference member_workout_assignments in any policy,
   so the EXISTS subquery on members cannot recurse back into
   member_workout_assignments.

   The new policy keeps both access paths in a single EXISTS on members:
     - Member reads rows where members.user_id = auth.uid() (own assignments)
     - Trainer reads rows where members.trainer_id = auth.uid() (assignments
       for members they coach)

4. What is NOT changed
   - No schema changes.
   - INSERT / UPDATE / DELETE policies on member_workout_assignments are
     untouched. They reference workout_plans, which is safe: the
     member_workout_assignments SELECT policy no longer references
     workout_plans, so no recursive cycle exists.
   - workout_plans and workout_plan_exercises policies are untouched.
   - No frontend, backend, routing, or auth changes.

5. Security
   - RLS remains enabled.
   - All checks use auth.uid().
   - A member can still read only their own assignments.
   - A trainer can read only assignments for members they coach
     (members.trainer_id = auth.uid()), matching the Trainer Portal's
     existing member visibility (select_members trainer_id branch).
   - No USING (true) bypasses.

6. Idempotency
   DROP POLICY IF EXISTS before CREATE POLICY.
*/

DROP POLICY IF EXISTS "select_member_workout_assignments" ON member_workout_assignments;

CREATE POLICY "select_member_workout_assignments"
  ON member_workout_assignments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM members m
      WHERE m.id = member_workout_assignments.member_id
        AND (
          m.user_id = auth.uid()
          OR m.trainer_id = auth.uid()
        )
    )
  );
