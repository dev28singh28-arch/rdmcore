/*
Phase 3 (safe): strict multi-gym RLS isolation
- additive migration only
- helper-driven role/gym checks (SECURITY DEFINER)
- no direct RLS-table subqueries inside policy expressions
*/

-- ---------------------------------------------------------------------------
-- Private helper schema + functions
-- ---------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS private;

REVOKE ALL ON SCHEMA private FROM PUBLIC;
REVOKE ALL ON SCHEMA private FROM anon;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE OR REPLACE FUNCTION private.current_user_gym_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT u.gym_id
  FROM public.users AS u
  WHERE u.id = auth.uid()
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION private.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT u.role
  FROM public.users AS u
  WHERE u.id = auth.uid()
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION private.is_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT private.current_user_role() = 'owner';
$$;

CREATE OR REPLACE FUNCTION private.is_owner_or_receptionist()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT private.current_user_role() IN ('owner', 'receptionist');
$$;

CREATE OR REPLACE FUNCTION private.is_staff_role()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT private.current_user_role() IN ('owner', 'receptionist');
$$;

CREATE OR REPLACE FUNCTION private.staff_in_same_gym(p_staff_id uuid, p_gym_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff s
    WHERE s.id = p_staff_id
      AND s.gym_id = p_gym_id
  );
$$;

CREATE OR REPLACE FUNCTION private.member_in_same_gym(p_member_id uuid, p_gym_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.members m
    WHERE m.id = p_member_id
      AND m.gym_id = p_gym_id
  );
$$;

CREATE OR REPLACE FUNCTION private.member_owned_by_auth_in_gym(p_member_id uuid, p_gym_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.members m
    WHERE m.id = p_member_id
      AND m.gym_id = p_gym_id
      AND m.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION private.member_trainer_is_auth_in_gym(p_member_id uuid, p_gym_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.members m
    WHERE m.id = p_member_id
      AND m.gym_id = p_gym_id
      AND m.trainer_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION private.workout_plan_in_same_gym(p_workout_plan_id uuid, p_gym_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workout_plans wp
    WHERE wp.id = p_workout_plan_id
      AND wp.gym_id = p_gym_id
  );
$$;

CREATE OR REPLACE FUNCTION private.workout_plan_owned_by_auth_in_gym(p_workout_plan_id uuid, p_gym_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workout_plans wp
    WHERE wp.id = p_workout_plan_id
      AND wp.gym_id = p_gym_id
      AND wp.trainer_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION private.member_has_assignment_to_plan_in_gym(p_workout_plan_id uuid, p_gym_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.member_workout_assignments a
    JOIN public.members m ON m.id = a.member_id
    WHERE a.workout_plan_id = p_workout_plan_id
      AND a.gym_id = p_gym_id
      AND m.gym_id = p_gym_id
      AND m.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION private.assignment_visible_to_auth_in_gym(p_member_id uuid, p_workout_plan_id uuid, p_gym_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT (
    private.member_in_same_gym(p_member_id, p_gym_id)
    AND private.workout_plan_in_same_gym(p_workout_plan_id, p_gym_id)
    AND (
      private.member_owned_by_auth_in_gym(p_member_id, p_gym_id)
      OR private.member_trainer_is_auth_in_gym(p_member_id, p_gym_id)
    )
  );
$$;

CREATE OR REPLACE FUNCTION private.assignment_manageable_by_auth_in_gym(p_member_id uuid, p_workout_plan_id uuid, p_gym_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT (
    private.member_trainer_is_auth_in_gym(p_member_id, p_gym_id)
    AND private.workout_plan_in_same_gym(p_workout_plan_id, p_gym_id)
  );
$$;

CREATE OR REPLACE FUNCTION private.progress_note_visible_to_auth_in_gym(p_member_id uuid, p_trainer_id uuid, p_gym_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT (
    private.member_in_same_gym(p_member_id, p_gym_id)
    AND (
      private.is_staff_role()
      OR (
        p_trainer_id = auth.uid()
        AND private.member_trainer_is_auth_in_gym(p_member_id, p_gym_id)
      )
    )
  );
$$;

REVOKE ALL ON FUNCTION private.current_user_gym_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.current_user_gym_id() FROM anon;
GRANT EXECUTE ON FUNCTION private.current_user_gym_id() TO authenticated;

REVOKE ALL ON FUNCTION private.current_user_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.current_user_role() FROM anon;
GRANT EXECUTE ON FUNCTION private.current_user_role() TO authenticated;

REVOKE ALL ON FUNCTION private.is_owner() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_owner() FROM anon;
GRANT EXECUTE ON FUNCTION private.is_owner() TO authenticated;

REVOKE ALL ON FUNCTION private.is_owner_or_receptionist() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_owner_or_receptionist() FROM anon;
GRANT EXECUTE ON FUNCTION private.is_owner_or_receptionist() TO authenticated;

REVOKE ALL ON FUNCTION private.is_staff_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_staff_role() FROM anon;
GRANT EXECUTE ON FUNCTION private.is_staff_role() TO authenticated;

REVOKE ALL ON FUNCTION private.staff_in_same_gym(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.staff_in_same_gym(uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION private.staff_in_same_gym(uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION private.member_in_same_gym(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.member_in_same_gym(uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION private.member_in_same_gym(uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION private.member_owned_by_auth_in_gym(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.member_owned_by_auth_in_gym(uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION private.member_owned_by_auth_in_gym(uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION private.member_trainer_is_auth_in_gym(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.member_trainer_is_auth_in_gym(uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION private.member_trainer_is_auth_in_gym(uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION private.workout_plan_in_same_gym(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.workout_plan_in_same_gym(uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION private.workout_plan_in_same_gym(uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION private.workout_plan_owned_by_auth_in_gym(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.workout_plan_owned_by_auth_in_gym(uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION private.workout_plan_owned_by_auth_in_gym(uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION private.member_has_assignment_to_plan_in_gym(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.member_has_assignment_to_plan_in_gym(uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION private.member_has_assignment_to_plan_in_gym(uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION private.assignment_visible_to_auth_in_gym(uuid, uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.assignment_visible_to_auth_in_gym(uuid, uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION private.assignment_visible_to_auth_in_gym(uuid, uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION private.assignment_manageable_by_auth_in_gym(uuid, uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.assignment_manageable_by_auth_in_gym(uuid, uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION private.assignment_manageable_by_auth_in_gym(uuid, uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION private.progress_note_visible_to_auth_in_gym(uuid, uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.progress_note_visible_to_auth_in_gym(uuid, uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION private.progress_note_visible_to_auth_in_gym(uuid, uuid, uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- Revoke unnecessary anon table grants (sensitive tables)
-- ---------------------------------------------------------------------------
REVOKE ALL PRIVILEGES ON TABLE public.staff FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.membership_plans FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.expenses FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.payments FROM anon;

-- ---------------------------------------------------------------------------
-- public.gyms
-- ---------------------------------------------------------------------------
ALTER TABLE public.gyms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_gym" ON public.gyms;
CREATE POLICY "select_own_gym"
ON public.gyms FOR SELECT
TO authenticated
USING (id = private.current_user_gym_id());

-- ---------------------------------------------------------------------------
-- public.users
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "select_own_profile" ON public.users;
CREATE POLICY "select_own_profile"
ON public.users FOR SELECT
TO authenticated
USING (
  gym_id = private.current_user_gym_id()
  AND (
    auth.uid() = id
    OR private.is_staff_role()
  )
);

DROP POLICY IF EXISTS "insert_own_profile" ON public.users;
CREATE POLICY "insert_own_profile"
ON public.users FOR INSERT
TO authenticated
WITH CHECK (false);

DROP POLICY IF EXISTS "update_own_profile" ON public.users;
CREATE POLICY "update_own_profile"
ON public.users FOR UPDATE
TO authenticated
USING (
  auth.uid() = id
  AND gym_id = private.current_user_gym_id()
)
WITH CHECK (
  auth.uid() = id
  AND gym_id = private.current_user_gym_id()
);

DROP POLICY IF EXISTS "delete_own_profile" ON public.users;
CREATE POLICY "delete_own_profile"
ON public.users FOR DELETE
TO authenticated
USING (
  auth.uid() = id
  AND gym_id = private.current_user_gym_id()
);

-- ---------------------------------------------------------------------------
-- public.staff
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "allow_anon_select_staff" ON public.staff;
DROP POLICY IF EXISTS "allow_authenticated_select_staff" ON public.staff;
CREATE POLICY "allow_authenticated_select_staff"
ON public.staff FOR SELECT
TO authenticated
USING (gym_id = private.current_user_gym_id());

DROP POLICY IF EXISTS "insert_staff" ON public.staff;
CREATE POLICY "insert_staff"
ON public.staff FOR INSERT
TO authenticated
WITH CHECK (
  private.is_owner()
  AND gym_id = private.current_user_gym_id()
);

DROP POLICY IF EXISTS "update_staff" ON public.staff;
CREATE POLICY "update_staff"
ON public.staff FOR UPDATE
TO authenticated
USING (
  gym_id = private.current_user_gym_id()
  AND (id = auth.uid() OR private.is_owner())
)
WITH CHECK (
  gym_id = private.current_user_gym_id()
  AND (id = auth.uid() OR private.is_owner())
);

DROP POLICY IF EXISTS "delete_staff" ON public.staff;
CREATE POLICY "delete_staff"
ON public.staff FOR DELETE
TO authenticated
USING (
  private.is_owner()
  AND gym_id = private.current_user_gym_id()
);

-- ---------------------------------------------------------------------------
-- public.members
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "select_members" ON public.members;
CREATE POLICY "select_members"
ON public.members FOR SELECT
TO authenticated
USING (
  gym_id = private.current_user_gym_id()
  AND (
    private.is_staff_role()
    OR user_id = auth.uid()
    OR trainer_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "insert_members" ON public.members;
CREATE POLICY "insert_members"
ON public.members FOR INSERT
TO authenticated
WITH CHECK (
  private.is_staff_role()
  AND gym_id = private.current_user_gym_id()
  AND (
    trainer_id IS NULL
    OR private.staff_in_same_gym(trainer_id, gym_id)
  )
);

DROP POLICY IF EXISTS "update_members" ON public.members;
CREATE POLICY "update_members"
ON public.members FOR UPDATE
TO authenticated
USING (
  private.is_staff_role()
  AND gym_id = private.current_user_gym_id()
)
WITH CHECK (
  private.is_staff_role()
  AND gym_id = private.current_user_gym_id()
  AND (
    trainer_id IS NULL
    OR private.staff_in_same_gym(trainer_id, gym_id)
  )
);

DROP POLICY IF EXISTS "delete_members" ON public.members;
CREATE POLICY "delete_members"
ON public.members FOR DELETE
TO authenticated
USING (
  private.is_staff_role()
  AND gym_id = private.current_user_gym_id()
);

-- ---------------------------------------------------------------------------
-- public.attendance
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "select_attendance" ON public.attendance;
CREATE POLICY "select_attendance"
ON public.attendance FOR SELECT
TO authenticated
USING (
  gym_id = private.current_user_gym_id()
  AND private.member_in_same_gym(member_id, gym_id)
);

DROP POLICY IF EXISTS "insert_attendance" ON public.attendance;
CREATE POLICY "insert_attendance"
ON public.attendance FOR INSERT
TO authenticated
WITH CHECK (
  private.is_owner_or_receptionist()
  AND gym_id = private.current_user_gym_id()
  AND private.member_in_same_gym(member_id, gym_id)
);

DROP POLICY IF EXISTS "update_attendance" ON public.attendance;
CREATE POLICY "update_attendance"
ON public.attendance FOR UPDATE
TO authenticated
USING (
  private.is_owner_or_receptionist()
  AND gym_id = private.current_user_gym_id()
  AND private.member_in_same_gym(member_id, gym_id)
)
WITH CHECK (
  private.is_owner_or_receptionist()
  AND gym_id = private.current_user_gym_id()
  AND private.member_in_same_gym(member_id, gym_id)
);

DROP POLICY IF EXISTS "delete_attendance" ON public.attendance;
CREATE POLICY "delete_attendance"
ON public.attendance FOR DELETE
TO authenticated
USING (
  private.is_owner_or_receptionist()
  AND gym_id = private.current_user_gym_id()
  AND private.member_in_same_gym(member_id, gym_id)
);

-- ---------------------------------------------------------------------------
-- public.membership_plans
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "allow_anon_select_membership_plans" ON public.membership_plans;
DROP POLICY IF EXISTS "allow_authenticated_select_membership_plans" ON public.membership_plans;
CREATE POLICY "allow_authenticated_select_membership_plans"
ON public.membership_plans FOR SELECT
TO authenticated
USING (gym_id = private.current_user_gym_id());

DROP POLICY IF EXISTS "insert_membership_plans" ON public.membership_plans;
CREATE POLICY "insert_membership_plans"
ON public.membership_plans FOR INSERT
TO authenticated
WITH CHECK (
  private.is_owner()
  AND gym_id = private.current_user_gym_id()
);

DROP POLICY IF EXISTS "update_membership_plans" ON public.membership_plans;
CREATE POLICY "update_membership_plans"
ON public.membership_plans FOR UPDATE
TO authenticated
USING (
  private.is_owner()
  AND gym_id = private.current_user_gym_id()
)
WITH CHECK (
  private.is_owner()
  AND gym_id = private.current_user_gym_id()
);

DROP POLICY IF EXISTS "delete_membership_plans" ON public.membership_plans;
CREATE POLICY "delete_membership_plans"
ON public.membership_plans FOR DELETE
TO authenticated
USING (
  private.is_owner()
  AND gym_id = private.current_user_gym_id()
);

-- ---------------------------------------------------------------------------
-- public.payments
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "allow_anon_select_payments" ON public.payments;
DROP POLICY IF EXISTS "allow_authenticated_select_payments" ON public.payments;
DROP POLICY IF EXISTS "select_payments" ON public.payments;
CREATE POLICY "select_payments"
ON public.payments FOR SELECT
TO authenticated
USING (
  gym_id = private.current_user_gym_id()
  AND private.member_in_same_gym(member_id, gym_id)
  AND (
    private.is_owner_or_receptionist()
    OR private.member_owned_by_auth_in_gym(member_id, gym_id)
  )
);

DROP POLICY IF EXISTS "insert_payments" ON public.payments;
CREATE POLICY "insert_payments"
ON public.payments FOR INSERT
TO authenticated
WITH CHECK (
  gym_id = private.current_user_gym_id()
  AND private.member_in_same_gym(member_id, gym_id)
  AND (
    private.is_owner_or_receptionist()
    OR private.member_owned_by_auth_in_gym(member_id, gym_id)
  )
);

DROP POLICY IF EXISTS "update_payments" ON public.payments;
CREATE POLICY "update_payments"
ON public.payments FOR UPDATE
TO authenticated
USING (
  private.is_owner_or_receptionist()
  AND gym_id = private.current_user_gym_id()
  AND private.member_in_same_gym(member_id, gym_id)
)
WITH CHECK (
  private.is_owner_or_receptionist()
  AND gym_id = private.current_user_gym_id()
  AND private.member_in_same_gym(member_id, gym_id)
);

DROP POLICY IF EXISTS "delete_payments" ON public.payments;
CREATE POLICY "delete_payments"
ON public.payments FOR DELETE
TO authenticated
USING (
  private.is_owner_or_receptionist()
  AND gym_id = private.current_user_gym_id()
  AND private.member_in_same_gym(member_id, gym_id)
);

-- ---------------------------------------------------------------------------
-- public.expenses
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "allow_anon_select_expenses" ON public.expenses;
DROP POLICY IF EXISTS "allow_authenticated_select_expenses" ON public.expenses;
CREATE POLICY "allow_authenticated_select_expenses"
ON public.expenses FOR SELECT
TO authenticated
USING (gym_id = private.current_user_gym_id());

DROP POLICY IF EXISTS "insert_expenses" ON public.expenses;
CREATE POLICY "insert_expenses"
ON public.expenses FOR INSERT
TO authenticated
WITH CHECK (
  private.is_owner()
  AND gym_id = private.current_user_gym_id()
);

DROP POLICY IF EXISTS "update_expenses" ON public.expenses;
CREATE POLICY "update_expenses"
ON public.expenses FOR UPDATE
TO authenticated
USING (
  private.is_owner()
  AND gym_id = private.current_user_gym_id()
)
WITH CHECK (
  private.is_owner()
  AND gym_id = private.current_user_gym_id()
);

DROP POLICY IF EXISTS "delete_expenses" ON public.expenses;
CREATE POLICY "delete_expenses"
ON public.expenses FOR DELETE
TO authenticated
USING (
  private.is_owner()
  AND gym_id = private.current_user_gym_id()
);

-- ---------------------------------------------------------------------------
-- public.workout_plans
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "select_own_workout_plans" ON public.workout_plans;
CREATE POLICY "select_own_workout_plans"
ON public.workout_plans FOR SELECT
TO authenticated
USING (
  trainer_id = auth.uid()
  AND gym_id = private.current_user_gym_id()
);

DROP POLICY IF EXISTS "select_assigned_workout_plans" ON public.workout_plans;
CREATE POLICY "select_assigned_workout_plans"
ON public.workout_plans FOR SELECT
TO authenticated
USING (
  gym_id = private.current_user_gym_id()
  AND private.member_has_assignment_to_plan_in_gym(id, gym_id)
);

DROP POLICY IF EXISTS "insert_own_workout_plans" ON public.workout_plans;
CREATE POLICY "insert_own_workout_plans"
ON public.workout_plans FOR INSERT
TO authenticated
WITH CHECK (
  trainer_id = auth.uid()
  AND gym_id = private.current_user_gym_id()
);

DROP POLICY IF EXISTS "update_own_workout_plans" ON public.workout_plans;
CREATE POLICY "update_own_workout_plans"
ON public.workout_plans FOR UPDATE
TO authenticated
USING (
  trainer_id = auth.uid()
  AND gym_id = private.current_user_gym_id()
)
WITH CHECK (
  trainer_id = auth.uid()
  AND gym_id = private.current_user_gym_id()
);

DROP POLICY IF EXISTS "delete_own_workout_plans" ON public.workout_plans;
CREATE POLICY "delete_own_workout_plans"
ON public.workout_plans FOR DELETE
TO authenticated
USING (
  trainer_id = auth.uid()
  AND gym_id = private.current_user_gym_id()
);

-- ---------------------------------------------------------------------------
-- public.workout_plan_exercises
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "select_own_workout_plan_exercises" ON public.workout_plan_exercises;
CREATE POLICY "select_own_workout_plan_exercises"
ON public.workout_plan_exercises FOR SELECT
TO authenticated
USING (
  gym_id = private.current_user_gym_id()
  AND private.workout_plan_owned_by_auth_in_gym(workout_plan_id, gym_id)
);

DROP POLICY IF EXISTS "select_assigned_workout_plan_exercises" ON public.workout_plan_exercises;
CREATE POLICY "select_assigned_workout_plan_exercises"
ON public.workout_plan_exercises FOR SELECT
TO authenticated
USING (
  gym_id = private.current_user_gym_id()
  AND private.workout_plan_in_same_gym(workout_plan_id, gym_id)
  AND private.member_has_assignment_to_plan_in_gym(workout_plan_id, gym_id)
);

DROP POLICY IF EXISTS "insert_own_workout_plan_exercises" ON public.workout_plan_exercises;
CREATE POLICY "insert_own_workout_plan_exercises"
ON public.workout_plan_exercises FOR INSERT
TO authenticated
WITH CHECK (
  gym_id = private.current_user_gym_id()
  AND private.workout_plan_owned_by_auth_in_gym(workout_plan_id, gym_id)
);

DROP POLICY IF EXISTS "update_own_workout_plan_exercises" ON public.workout_plan_exercises;
CREATE POLICY "update_own_workout_plan_exercises"
ON public.workout_plan_exercises FOR UPDATE
TO authenticated
USING (
  gym_id = private.current_user_gym_id()
  AND private.workout_plan_owned_by_auth_in_gym(workout_plan_id, gym_id)
)
WITH CHECK (
  gym_id = private.current_user_gym_id()
  AND private.workout_plan_owned_by_auth_in_gym(workout_plan_id, gym_id)
);

DROP POLICY IF EXISTS "delete_own_workout_plan_exercises" ON public.workout_plan_exercises;
CREATE POLICY "delete_own_workout_plan_exercises"
ON public.workout_plan_exercises FOR DELETE
TO authenticated
USING (
  gym_id = private.current_user_gym_id()
  AND private.workout_plan_owned_by_auth_in_gym(workout_plan_id, gym_id)
);

-- ---------------------------------------------------------------------------
-- public.member_workout_assignments
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "select_member_workout_assignments" ON public.member_workout_assignments;
CREATE POLICY "select_member_workout_assignments"
ON public.member_workout_assignments FOR SELECT
TO authenticated
USING (
  gym_id = private.current_user_gym_id()
  AND private.assignment_visible_to_auth_in_gym(member_id, workout_plan_id, gym_id)
);

DROP POLICY IF EXISTS "insert_member_workout_assignments" ON public.member_workout_assignments;
CREATE POLICY "insert_member_workout_assignments"
ON public.member_workout_assignments FOR INSERT
TO authenticated
WITH CHECK (
  gym_id = private.current_user_gym_id()
  AND private.assignment_manageable_by_auth_in_gym(member_id, workout_plan_id, gym_id)
);

DROP POLICY IF EXISTS "update_member_workout_assignments" ON public.member_workout_assignments;
CREATE POLICY "update_member_workout_assignments"
ON public.member_workout_assignments FOR UPDATE
TO authenticated
USING (
  gym_id = private.current_user_gym_id()
  AND private.assignment_manageable_by_auth_in_gym(member_id, workout_plan_id, gym_id)
)
WITH CHECK (
  gym_id = private.current_user_gym_id()
  AND private.assignment_manageable_by_auth_in_gym(member_id, workout_plan_id, gym_id)
);

DROP POLICY IF EXISTS "delete_member_workout_assignments" ON public.member_workout_assignments;
CREATE POLICY "delete_member_workout_assignments"
ON public.member_workout_assignments FOR DELETE
TO authenticated
USING (
  gym_id = private.current_user_gym_id()
  AND private.assignment_manageable_by_auth_in_gym(member_id, workout_plan_id, gym_id)
);

-- ---------------------------------------------------------------------------
-- public.member_progress_notes
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "select_member_progress_notes" ON public.member_progress_notes;
CREATE POLICY "select_member_progress_notes"
ON public.member_progress_notes FOR SELECT
TO authenticated
USING (
  gym_id = private.current_user_gym_id()
  AND private.progress_note_visible_to_auth_in_gym(member_id, trainer_id, gym_id)
);

DROP POLICY IF EXISTS "insert_member_progress_notes" ON public.member_progress_notes;
CREATE POLICY "insert_member_progress_notes"
ON public.member_progress_notes FOR INSERT
TO authenticated
WITH CHECK (
  gym_id = private.current_user_gym_id()
  AND private.progress_note_visible_to_auth_in_gym(member_id, trainer_id, gym_id)
);

DROP POLICY IF EXISTS "update_member_progress_notes" ON public.member_progress_notes;
CREATE POLICY "update_member_progress_notes"
ON public.member_progress_notes FOR UPDATE
TO authenticated
USING (
  gym_id = private.current_user_gym_id()
  AND private.progress_note_visible_to_auth_in_gym(member_id, trainer_id, gym_id)
)
WITH CHECK (
  gym_id = private.current_user_gym_id()
  AND private.progress_note_visible_to_auth_in_gym(member_id, trainer_id, gym_id)
);

DROP POLICY IF EXISTS "delete_member_progress_notes" ON public.member_progress_notes;
CREATE POLICY "delete_member_progress_notes"
ON public.member_progress_notes FOR DELETE
TO authenticated
USING (
  gym_id = private.current_user_gym_id()
  AND private.progress_note_visible_to_auth_in_gym(member_id, trainer_id, gym_id)
);
