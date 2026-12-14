-- ============================================================
-- HEARTHSIDE
-- Migration 004: Restrict Membership Table Privileges
-- ============================================================

-- Remove unnecessary direct client privileges.
revoke all privileges
  on table public.household_memberships
  from public, anon, authenticated;

revoke all privileges
  on table public.member_permissions
  from public, anon, authenticated;

-- Restore read-only access for signed-in users.
grant select
  on table public.household_memberships
  to authenticated;

grant select
  on table public.member_permissions
  to authenticated;

-- ============================================================
-- END OF MIGRATION 004
-- ============================================================
