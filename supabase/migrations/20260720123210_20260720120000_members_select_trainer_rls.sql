/*
# Grant trainers SELECT access to their assigned members

## Purpose
Trainers were previously unable to read any rows from `members` because the
existing SELECT policy (`select_members`) only permitted access via
`is_staff()` (which covers `owner` + `receptionist` roles only) or via
`user_id = auth.uid()` (which only matches the member's own account).

Trainers are assigned to members through `members.trainer_id`, which holds the
trainer's `auth.users.id`. No existing policy referenced `trainer_id`, so every
trainer SELECT returned zero rows regardless of assignments.

## Changes
- Drops and recreates ONLY the `select_members` SELECT policy on `members`.
- New qualifier adds a third branch: `trainer_id = auth.uid()`.

## Security
- Strictly additive — no existing branch is removed or weakened.
- New branch is a real ownership check (trainer's own auth uid), not a bypass.
- INSERT / UPDATE / DELETE policies are untouched. Trainers still cannot write
  to `members`.
- Owner access unchanged (`is_staff()` still covers owner).
- Receptionist access unchanged (`is_staff()` still covers receptionist).
- Member access unchanged (`user_id = auth.uid()` branch preserved).

## Affected objects
- `public.members` — SELECT policy only.
*/

DROP POLICY IF EXISTS "select_members" ON public.members;

CREATE POLICY "select_members"
ON public.members FOR SELECT
TO authenticated
USING (
  is_staff()
  OR (user_id = auth.uid())
  OR (trainer_id = auth.uid())
);
