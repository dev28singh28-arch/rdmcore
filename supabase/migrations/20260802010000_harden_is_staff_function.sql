/*
# Harden public.is_staff() function

- Retains SECURITY DEFINER
- Sets explicit search_path = public to prevent search path injection
- Revokes EXECUTE privilege from PUBLIC and anon
- Grants EXECUTE privilege to authenticated and service_role
- Keeps function body and all dependent RLS policies unchanged
*/

ALTER FUNCTION public.is_staff()
  SECURITY DEFINER
  SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.is_staff() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_staff() FROM anon;

GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated, service_role;
