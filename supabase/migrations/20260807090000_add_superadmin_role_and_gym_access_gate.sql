/*
Add superadmin role and block suspended/inactive gyms from normal app access.
Minimal additive change only.
*/

ALTER TABLE public.users
  DROP CONSTRAINT IF EXISTS users_role_check;

ALTER TABLE public.users
  ADD CONSTRAINT users_role_check
  CHECK (role IN ('superadmin', 'owner', 'receptionist', 'trainer', 'member'));

CREATE OR REPLACE FUNCTION private.current_user_gym_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT u.gym_id
  FROM public.users AS u
  JOIN public.gyms AS g
    ON g.id = u.gym_id
  WHERE u.id = auth.uid()
    AND g.status = 'active'
  LIMIT 1;
$$;