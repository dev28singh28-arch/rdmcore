/*
# Workout Foundation (Phase 1)

1. Purpose
   Establish the database foundation for trainer-led workout planning.
   This phase ONLY creates the two foundational tables and their RLS policies.
   No pages, components, forms, CRUD UI, assignment UI, or member workout UI are
   included in this phase. Existing tables, migrations, RLS, business logic,
   routing, and UI/UX are untouched.

2. New Tables
   - workout_plans
       - id           (uuid, primary key, defaults to gen_random_uuid())
       - trainer_id   (uuid, foreign key -> staff.id, ON DELETE CASCADE,
                       NOT NULL)
       - name         (text, NOT NULL)
       - description  (text, nullable)
       - created_at   (timestamptz, NOT NULL, defaults to now())
   - member_workout_assignments
       - id              (uuid, primary key, defaults to gen_random_uuid())
       - member_id       (uuid, foreign key -> members.id, ON DELETE CASCADE,
                          NOT NULL)
       - workout_plan_id (uuid, foreign key -> workout_plans.id,
                          ON DELETE CASCADE, NOT NULL)
       - assigned_at     (timestamptz, NOT NULL, defaults to now())

3. Security
   - RLS enabled on both new tables.
   - Both tables are locked down by default; only the explicit policies below
     grant access. Policies are scoped to authenticated users.
   - workout_plans:
       - SELECT  : trainer owns the plan (trainer_id resolves to staff.id,
                   and staff.id is the auth user id for trainer accounts).
       - INSERT  : authenticated user must be the trainer being referenced.
       - UPDATE  : same ownership as SELECT.
       - DELETE  : same ownership as SELECT.
   - member_workout_assignments:
       - SELECT  : the assigned member's linked auth user OR the trainer who
                   owns the referenced workout plan.
       - INSERT  : the trainer who owns the referenced workout plan.
       - UPDATE  : the trainer who owns the referenced workout plan.
       - DELETE  : the trainer who owns the referenced workout plan.
   - Policies are idempotent (DROP POLICY IF EXISTS before CREATE POLICY).
   - auth.uid() is used for all ownership checks (never current_user).

4. Non-goals / Out of scope
   - No workout exercises, sets/reps, schedule, or progress tracking tables.
   - No UI, CRUD, forms, or assignment screens.
   - No changes to existing tables, migrations, RLS, or business logic.

5. Important notes
   - staff.id is the same UUID as the trainer's auth.users.id (per existing
     create-seed-user edge function behavior), so auth.uid() = staff.id holds
     for trainer accounts. This is reused, not introduced, by these policies.
   - members.user_id links a member row to its auth user; this is reused for
     the member-side SELECT policy on assignments.
*/

-- ---------------------------------------------------------------------------
-- workout_plans
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS workout_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trainer_id uuid NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE workout_plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_workout_plans" ON workout_plans;
CREATE POLICY "select_own_workout_plans"
  ON workout_plans FOR SELECT
  TO authenticated
  USING (trainer_id = auth.uid());

DROP POLICY IF EXISTS "insert_own_workout_plans" ON workout_plans;
CREATE POLICY "insert_own_workout_plans"
  ON workout_plans FOR INSERT
  TO authenticated
  WITH CHECK (trainer_id = auth.uid());

DROP POLICY IF EXISTS "update_own_workout_plans" ON workout_plans;
CREATE POLICY "update_own_workout_plans"
  ON workout_plans FOR UPDATE
  TO authenticated
  USING (trainer_id = auth.uid())
  WITH CHECK (trainer_id = auth.uid());

DROP POLICY IF EXISTS "delete_own_workout_plans" ON workout_plans;
CREATE POLICY "delete_own_workout_plans"
  ON workout_plans FOR DELETE
  TO authenticated
  USING (trainer_id = auth.uid());

-- ---------------------------------------------------------------------------
-- member_workout_assignments
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS member_workout_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  workout_plan_id uuid NOT NULL REFERENCES workout_plans(id) ON DELETE CASCADE,
  assigned_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE member_workout_assignments ENABLE ROW LEVEL SECURITY;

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
    OR EXISTS (
      SELECT 1 FROM workout_plans wp
      WHERE wp.id = member_workout_assignments.workout_plan_id
        AND wp.trainer_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "insert_member_workout_assignments" ON member_workout_assignments;
CREATE POLICY "insert_member_workout_assignments"
  ON member_workout_assignments FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM workout_plans wp
      WHERE wp.id = member_workout_assignments.workout_plan_id
        AND wp.trainer_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "update_member_workout_assignments" ON member_workout_assignments;
CREATE POLICY "update_member_workout_assignments"
  ON member_workout_assignments FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM workout_plans wp
      WHERE wp.id = member_workout_assignments.workout_plan_id
        AND wp.trainer_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM workout_plans wp
      WHERE wp.id = member_workout_assignments.workout_plan_id
        AND wp.trainer_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "delete_member_workout_assignments" ON member_workout_assignments;
CREATE POLICY "delete_member_workout_assignments"
  ON member_workout_assignments FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM workout_plans wp
      WHERE wp.id = member_workout_assignments.workout_plan_id
        AND wp.trainer_id = auth.uid()
    )
  );
