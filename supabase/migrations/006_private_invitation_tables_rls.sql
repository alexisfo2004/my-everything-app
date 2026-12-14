-- Defense in depth: turn on row level security for the private invitation tables.
-- No policies are created, so any role without bypass rights is denied by default.
-- SECURITY DEFINER functions owned by postgres are not affected.
alter table private.household_invitation_secrets enable row level security;
alter table private.household_invitation_code_attempts enable row level security;
