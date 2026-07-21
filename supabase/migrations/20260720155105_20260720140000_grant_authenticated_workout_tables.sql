-- Grant authenticated role table-level privileges on workout tables.
-- RLS policies already exist and are unchanged; this only grants the
-- table-level privileges the authenticated role needs for RLS policies to
-- take effect (without GRANT, queries fail with 42501 permission denied).

GRANT SELECT, INSERT, UPDATE, DELETE ON public.workout_plans TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workout_plan_exercises TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.member_workout_assignments TO authenticated;
