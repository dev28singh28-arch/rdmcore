/*
# Workout Plan Exercises (Phase 5)

## Purpose
Store individual exercises that make up a trainer's workout plan. Each exercise
belongs to exactly one workout plan and is owned transitively by the trainer who
owns that plan. Trainers can only access exercises inside plans they own.

## New Tables
- `workout_plan_exercises`
  - `id`              (uuid, primary key, defaults to gen_random_uuid())
  - `workout_plan_id` (uuid, foreign key -> workout_plans.id, ON DELETE CASCADE,
                      NOT NULL) — the plan this exercise belongs to.
  - `exercise_name`   (text, NOT NULL) — name of the exercise.
  - `sets`            (integer, nullable) — number of sets.
  - `reps`            (text, nullable) — reps scheme as free text (e.g. "8-12",
                      "AMRAP") to support varied rep schemes.
  - `duration`        (text, nullable) — time-based duration (e.g. "30s", "2 min").
  - `rest_time`       (text, nullable) — rest between sets (e.g. "60s").
  - `notes`           (text, nullable) — coach notes / form cues.
  - `exercise_order`  (integer, NOT NULL, default 0) — ordering within the plan.
  - `created_at`      (timestamptz, NOT NULL, defaults to now()).

## Security
- RLS enabled on `workout_plan_exercises`.
- Four separate policies (SELECT / INSERT / UPDATE / DELETE), all scoped
  `TO authenticated` and gated on ownership of the parent workout plan:
  `EXISTS (SELECT 1 FROM workout_plans wp WHERE wp.id = workout_plan_exercises.workout_plan_id AND wp.trainer_id = auth.uid())`.
- This reuses the existing `workout_plans.trainer_id = auth.uid()` invariant
  (staff.id == auth.users.id for trainer accounts, per create-seed-user). No new
  auth assumptions are introduced.
- No changes to existing tables, migrations, RLS, or business logic.

## Important notes
1. Policies are idempotent (DROP POLICY IF EXISTS before CREATE POLICY).
2. `auth.uid()` is used for all ownership checks (never current_user).
3. The FK uses ON DELETE CASCADE so deleting a workout plan automatically
   removes its exercises (consistent with member_workout_assignments behavior).
4. An index on `workout_plan_id` is added for the common "list exercises for a
   plan" query.
*/

CREATE TABLE IF NOT EXISTS workout_plan_exercises (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workout_plan_id uuid NOT NULL REFERENCES workout_plans(id) ON DELETE CASCADE,
  exercise_name text NOT NULL,
  sets integer,
  reps text,
  duration text,
  rest_time text,
  notes text,
  exercise_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_workout_plan_exercises_plan_id
  ON workout_plan_exercises(workout_plan_id);

ALTER TABLE workout_plan_exercises ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_workout_plan_exercises" ON workout_plan_exercises;
CREATE POLICY "select_own_workout_plan_exercises"
  ON workout_plan_exercises FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM workout_plans wp
      WHERE wp.id = workout_plan_exercises.workout_plan_id
        AND wp.trainer_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "insert_own_workout_plan_exercises" ON workout_plan_exercises;
CREATE POLICY "insert_own_workout_plan_exercises"
  ON workout_plan_exercises FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM workout_plans wp
      WHERE wp.id = workout_plan_exercises.workout_plan_id
        AND wp.trainer_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "update_own_workout_plan_exercises" ON workout_plan_exercises;
CREATE POLICY "update_own_workout_plan_exercises"
  ON workout_plan_exercises FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM workout_plans wp
      WHERE wp.id = workout_plan_exercises.workout_plan_id
        AND wp.trainer_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM workout_plans wp
      WHERE wp.id = workout_plan_exercises.workout_plan_id
        AND wp.trainer_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "delete_own_workout_plan_exercises" ON workout_plan_exercises;
CREATE POLICY "delete_own_workout_plan_exercises"
  ON workout_plan_exercises FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM workout_plans wp
      WHERE wp.id = workout_plan_exercises.workout_plan_id
        AND wp.trainer_id = auth.uid()
    )
  );
