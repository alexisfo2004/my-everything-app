-- ============================================================
-- HEARTHSIDE
-- Migration 003: Household Membership Security
-- ============================================================

-- ------------------------------------------------------------
-- 1. RESTRICT DIRECT MEMBERSHIP AND PERMISSION CHANGES
-- ------------------------------------------------------------
-- Membership and permission changes must use controlled
-- database functions rather than direct client table writes.

revoke insert, update, delete
  on table public.household_memberships
  from anon, authenticated;

revoke insert, update, delete
  on table public.member_permissions
  from anon, authenticated;

grant select
  on table public.household_memberships
  to authenticated;

grant select
  on table public.member_permissions
  to authenticated;


-- ------------------------------------------------------------
-- 2. REMOVE DIRECT PERMISSION-MANAGEMENT POLICIES
-- ------------------------------------------------------------

drop policy if exists "Managers can add member permissions"
  on public.member_permissions;

drop policy if exists "Managers can update member permissions"
  on public.member_permissions;

drop policy if exists "Managers can remove member permissions"
  on public.member_permissions;


-- ------------------------------------------------------------
-- 3. OWNER-ONLY SECOND MANAGER APPOINTMENT
-- ------------------------------------------------------------
-- Only the household owner can appoint or remove the
-- additional manager. A manager cannot appoint another manager.
--
-- The existing unique index prevents more than one additional
-- manager per household, including concurrent appointments.

create or replace function public.set_household_manager(
  p_household_id uuid,
  p_member_user_id uuid,
  p_make_manager boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid;
  affected_rows integer;
begin
  current_user_id := auth.uid();

  if current_user_id is null then
    raise exception 'You must be signed in.';
  end if;

  if p_make_manager is null then
    raise exception 'A manager appointment decision is required.';
  end if;

  if not exists (
    select 1
    from public.households h
    join public.household_memberships owner_membership
      on owner_membership.household_id = h.id
     and owner_membership.user_id = h.owner_user_id
     and owner_membership.role = 'owner'
    where h.id = p_household_id
      and h.owner_user_id = current_user_id
      and owner_membership.user_id = current_user_id
  ) then
    raise exception 'Only the household owner can appoint or remove a manager.';
  end if;

  if p_make_manager then

    if exists (
      select 1
      from public.household_memberships
      where household_id = p_household_id
        and role = 'manager'
    ) then
      raise exception 'This household already has an additional manager.';
    end if;

    update public.household_memberships
    set role = 'manager'
    where household_id = p_household_id
      and user_id = p_member_user_id
      and member_type = 'adult'
      and role = 'member';

    get diagnostics affected_rows = row_count;

    if affected_rows = 0 then
      raise exception 'The selected adult member cannot be appointed as manager.';
    end if;

  else

    update public.household_memberships
    set role = 'member'
    where household_id = p_household_id
      and user_id = p_member_user_id
      and role = 'manager';

    get diagnostics affected_rows = row_count;

    if affected_rows = 0 then
      raise exception 'The selected member is not the additional manager.';
    end if;

  end if;
end;
$$;


-- ------------------------------------------------------------
-- 4. CONTROLLED ADULT / CHILD DESIGNATION
-- ------------------------------------------------------------
-- Household managers may change a regular member's designation.
-- Owners and managers must remain adults.

create or replace function public.update_household_member_type(
  p_household_id uuid,
  p_member_user_id uuid,
  p_member_type text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  affected_rows integer;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.';
  end if;

  if not public.is_household_manager(p_household_id) then
    raise exception 'You do not have permission to manage this household.';
  end if;

  if p_member_type is null or p_member_type not in ('adult', 'child') then
    raise exception 'Member type must be adult or child.';
  end if;

  update public.household_memberships
  set member_type = p_member_type
  where household_id = p_household_id
    and user_id = p_member_user_id
    and role = 'member';

  get diagnostics affected_rows = row_count;

  if affected_rows = 0 then
    raise exception 'The selected member cannot be updated.';
  end if;
end;
$$;


-- ------------------------------------------------------------
-- 5. CONTROLLED MEMBER REMOVAL
-- ------------------------------------------------------------
-- Removing a membership does not delete the person's account.
-- The owner cannot be removed through this operation.
-- Only the owner may remove the additional manager.
-- Demote the additional manager before removing their membership.

create or replace function public.remove_household_member(
  p_household_id uuid,
  p_member_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid;
  target_role text;
begin
  current_user_id := auth.uid();

  if current_user_id is null then
    raise exception 'You must be signed in.';
  end if;

  if not public.is_household_manager(p_household_id) then
    raise exception 'You do not have permission to manage this household.';
  end if;

  select role
  into target_role
  from public.household_memberships
  where household_id = p_household_id
    and user_id = p_member_user_id;

  if target_role is null then
    raise exception 'The selected household member was not found.';
  end if;

  if target_role = 'owner' then
    raise exception 'The household owner cannot be removed.';
  end if;

  if target_role = 'manager' then
    if not exists (
      select 1
      from public.households
      where id = p_household_id
        and owner_user_id = current_user_id
    ) then
      raise exception 'Only the household owner can remove the additional manager.';
    end if;

    raise exception 'Demote the additional manager before removing their membership.';
  end if;

  delete from public.household_memberships
  where household_id = p_household_id
    and user_id = p_member_user_id
    and role = 'member';
end;
$$;


-- ------------------------------------------------------------
-- 6. CONTROLLED MEMBER PERMISSION CHANGES
-- ------------------------------------------------------------
-- Only household managers may change permissions.
-- The actor is recorded automatically from the signed-in user.
-- Managers cannot modify permissions belonging to the owner
-- or additional manager through these functions.

create or replace function public.set_member_permission(
  p_household_id uuid,
  p_member_user_id uuid,
  p_permission_key text,
  p_is_allowed boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid;
begin
  current_user_id := auth.uid();

  if current_user_id is null then
    raise exception 'You must be signed in.';
  end if;

  if not public.is_household_manager(p_household_id) then
    raise exception 'You do not have permission to manage this household.';
  end if;

  if p_permission_key is null
     or char_length(trim(p_permission_key)) < 1
     or char_length(trim(p_permission_key)) > 100 then
    raise exception 'Permission key must be between 1 and 100 characters.';
  end if;

  if p_is_allowed is null then
    raise exception 'A permission value is required.';
  end if;

  if not exists (
    select 1
    from public.household_memberships
    where household_id = p_household_id
      and user_id = p_member_user_id
      and role = 'member'
  ) then
    raise exception 'Permissions can only be configured for regular household members.';
  end if;

  insert into public.member_permissions (
    household_id,
    member_user_id,
    permission_key,
    is_allowed,
    updated_by
  )
  values (
    p_household_id,
    p_member_user_id,
    trim(p_permission_key),
    p_is_allowed,
    current_user_id
  )
  on conflict (household_id, member_user_id, permission_key)
  do update set
    is_allowed = excluded.is_allowed,
    updated_by = excluded.updated_by,
    updated_at = now();
end;
$$;


-- ------------------------------------------------------------
-- 7. CONTROLLED MEMBER PERMISSION REMOVAL
-- ------------------------------------------------------------

create or replace function public.delete_member_permission(
  p_household_id uuid,
  p_member_user_id uuid,
  p_permission_key text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.';
  end if;

  if not public.is_household_manager(p_household_id) then
    raise exception 'You do not have permission to manage this household.';
  end if;

  if p_permission_key is null
     or char_length(trim(p_permission_key)) < 1
     or char_length(trim(p_permission_key)) > 100 then
    raise exception 'A valid permission key is required.';
  end if;

  if not exists (
    select 1
    from public.household_memberships
    where household_id = p_household_id
      and user_id = p_member_user_id
      and role = 'member'
  ) then
    raise exception 'Permissions can only be removed for regular household members.';
  end if;

  delete from public.member_permissions
  where household_id = p_household_id
    and member_user_id = p_member_user_id
    and permission_key = trim(p_permission_key);
end;
$$;


-- ------------------------------------------------------------
-- 8. RESTRICT FUNCTION EXECUTION
-- ------------------------------------------------------------
-- Functions are unavailable to anonymous users.
-- Authenticated users may execute the controlled operations.
-- Each function independently verifies the caller's authority.

revoke all on function public.set_household_manager(uuid, uuid, boolean)
  from public, anon, authenticated;

revoke all on function public.update_household_member_type(uuid, uuid, text)
  from public, anon, authenticated;

revoke all on function public.remove_household_member(uuid, uuid)
  from public, anon, authenticated;

revoke all on function public.set_member_permission(uuid, uuid, text, boolean)
  from public, anon, authenticated;

revoke all on function public.delete_member_permission(uuid, uuid, text)
  from public, anon, authenticated;

grant execute on function public.set_household_manager(uuid, uuid, boolean)
  to authenticated;

grant execute on function public.update_household_member_type(uuid, uuid, text)
  to authenticated;

grant execute on function public.remove_household_member(uuid, uuid)
  to authenticated;

grant execute on function public.set_member_permission(uuid, uuid, text, boolean)
  to authenticated;

grant execute on function public.delete_member_permission(uuid, uuid, text)
  to authenticated;


-- ------------------------------------------------------------
-- END OF MIGRATION 003
-- ------------------------------------------------------------
