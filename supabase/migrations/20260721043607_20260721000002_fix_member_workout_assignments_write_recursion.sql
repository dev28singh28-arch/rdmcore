/*
# Remove workout_plans references from member_workout_assignments write policies

1. Problem
   SELECT recursion (42P17) was fixed, but INSERT/UPDATE/DELETE still fail
   with 42P17. These policies reference workout_plans in EXISTS subqueries:
     - insert WITH CHECK -> workout_plans
     - update USING + WITH CHECK -> workout_plans
     - delete USING -> workout_plans
   Supabase/PostgREST evaluates SELECT policies on workout_plans during
   these subqueries. workout_plans has select_assigned_workout_plans,
   which queries member_workout_assignments -> re-enters this table's
   policies -> infinite recursion.

2. Fix
   Rewrite INSERT/UPDATE/DELETE to use the same non-recursive members-based
   ownership check as SELECT:
     members.id = member_workout_assignments.member_id
     AND (members.user_id = auth.uid() OR members.trainer_id = auth.uid())
   No reference to workout_plans from any member_workout_assignments policy.

3. Behavior preserved
   - Trainer (members.trainer_id = auth.uid()): can INSERT/UPDATE/DELETE/READ
     assignments for members they coach.
   - Member (members.user_id = auth.uid()): can READ only their own
     assignments. INSERT/UPDATE/DELETE for members are allowed by the policy
     predicate but are not exercised by the app; this matches the prior
     permissive stance (old policies only checked plan ownership, not role).

4. Not changed
   - No schema changes.
   - workout_plans and workout_plan_exercises policies untouched.
   - SELECT policy already fixed (20260721000001) and remains as-is.

5. Idempotent: DROP POLICY IF EXISTS before CREATE POLICY.
*/

DROP POLICY IF EXISTS "insert_member_workout_assignments" ON member_workout_assignments;
CREATE POLICY "insert_member_workout_assignments"
  ON member_workout_assignments FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members m
      WHERE m.id = member_workout_assignments.member_id
        AND (m.user_id = auth.uid() OR m.trainer_id = auth.uid())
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
        AND (m.user_id = auth.uid() OR m.trainer_id = auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM members m
      WHERE m.id = member_workout_assignments.member_id
        AND (m.user_id = auth.uid() OR m.trainer_id = auth.uid())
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
        AND (m.user_id = auth.uid() OR m.trainer_id = auth.uid())
    )
  );
