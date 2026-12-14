
-- ============================================================
-- HEARTHSIDE
-- Migration 002: Protect Household Ownership
-- ============================================================

-- Prevent ordinary updates from changing the household owner.
-- Household names and other permitted fields remain editable.
-- A dedicated ownership-transfer process can be added later.

create or replace function public.prevent_household_owner_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.owner_user_id is distinct from old.owner_user_id then
    raise exception
      'Household ownership cannot be changed through an ordinary update.';
  end if;

  return new;
end;
$$;

create trigger protect_household_owner
  before update on public.households
  for each row
  execute function public.prevent_household_owner_change();

-- ============================================================
-- END OF MIGRATION 002
-- ============================================================
