CREATE OR REPLACE FUNCTION public.is_staff() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
SELECT EXISTS (
SELECT 1 FROM public.users u
WHERE u.id = auth.uid()
AND u.role IN ('owner', 'receptionist')
);
$$;
