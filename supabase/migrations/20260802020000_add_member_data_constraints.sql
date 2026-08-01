/*
# Add member data validation and unique constraints (Corrected)

- Create unique index on email (case-insensitive, non-empty)
- Create unique index on phone (exact phone string, non-empty)
- Add check constraint on full_name (min 2 chars, letters and valid separators only)
- Add check constraint on phone (exact 10-digit Indian mobile format)
*/

CREATE UNIQUE INDEX IF NOT EXISTS members_email_unique_idx
ON public.members (lower(trim(email)))
WHERE email IS NOT NULL
  AND trim(email) <> '';

CREATE UNIQUE INDEX IF NOT EXISTS members_phone_unique_idx
ON public.members (phone)
WHERE phone IS NOT NULL
  AND trim(phone) <> '';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'members_full_name_check'
  ) THEN
    ALTER TABLE public.members
      ADD CONSTRAINT members_full_name_check
      CHECK (
        length(trim(full_name)) >= 2
        AND full_name ~ '^[a-zA-Z\s''.-]+$'
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'members_phone_check'
  ) THEN
    ALTER TABLE public.members
      ADD CONSTRAINT members_phone_check
      CHECK (
        phone ~ '^[6-9][0-9]{9}$'
      );
  END IF;
END $$;