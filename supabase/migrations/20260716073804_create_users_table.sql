/*
# Create users table linked to auth.users

## Purpose
Stores the application-level profile for every authenticated user, including
their assigned role within a gym client (Owner, Receptionist, Trainer, Member)
and account status. The table is the source of truth for role-based routing
after sign-in.

## New Tables
- `users`
  - `id` (uuid, primary key, references `auth.users(id)` ON DELETE CASCADE)
    — one row per auth account, 1:1 relationship.
  - `full_name` (text, not null) — display name shown across the UI.
  - `email` (text, not null, unique) — mirrors `auth.users.email` for convenient
    lookups without joining to the auth schema.
  - `phone` (text, nullable) — contact phone, optional at signup.
  - `role` (text, not null, default 'member') — one of 'owner', 'receptionist',
    'trainer', 'member'. Drives post-login redirect and sidebar navigation.
  - `status` (text, not null, default 'active') — account status, e.g. 'active'
    or 'inactive'. Used in future iterations to gate access.
  - `created_at` (timestamptz, default now()) — row creation timestamp.

## Security
- Row Level Security ENABLED on `users`.
- SELECT: an authenticated user can read only their own profile row
  (`auth.uid() = id`).
- INSERT: a newly signed-up user can insert their own profile row
  (`auth.uid() = id`). This allows the signup flow to create the profile from
  the client without needing a service-role bypass.
- UPDATE: an authenticated user can update only their own profile row
  (`auth.uid() = id`), both as the old and new row.
- DELETE: an authenticated user can delete only their own profile row.
- No `anon` access — this table is strictly for signed-in users.

## Notes
1. The `id` column is both the primary key and the foreign key to
   `auth.users(id)`. This guarantees a 1:1 relationship and lets us fetch the
   profile with `auth.uid()` without an extra join.
2. `role` is free-text with a CHECK constraint enforcing the four allowed values
   so invalid roles cannot be written.
3. `status` uses a CHECK constraint for 'active' / 'inactive' to keep the value
   space controlled for future iterations.
4. Policies are dropped before (re)creation to keep the migration idempotent.
*/

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  phone text,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'receptionist', 'trainer', 'member')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- SELECT: users can read their own profile
DROP POLICY IF EXISTS "select_own_profile" ON users;
CREATE POLICY "select_own_profile"
ON users FOR SELECT
TO authenticated
USING (auth.uid() = id);

-- INSERT: users can create their own profile row
DROP POLICY IF EXISTS "insert_own_profile" ON users;
CREATE POLICY "insert_own_profile"
ON users FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = id);

-- UPDATE: users can update their own profile row
DROP POLICY IF EXISTS "update_own_profile" ON users;
CREATE POLICY "update_own_profile"
ON users FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- DELETE: users can delete their own profile row
DROP POLICY IF EXISTS "delete_own_profile" ON users;
CREATE POLICY "delete_own_profile"
ON users FOR DELETE
TO authenticated
USING (auth.uid() = id);
