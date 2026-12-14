
-- ============================================================
-- HEARTHSIDE
-- Migration 001: Initial Account & Household Schema
-- ============================================================

-- ------------------------------------------------------------
-- 1. PROFILES
-- Individual profile information linked to Supabase Auth.
-- Authentication credentials remain in Supabase Auth.
-- ------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);


-- ------------------------------------------------------------
-- 2. HOUSEHOLDS
-- Each household has one owner.
-- ------------------------------------------------------------

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 100),
  owner_user_id uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);


-- ------------------------------------------------------------
-- 3. HOUSEHOLD MEMBERSHIPS
-- Connects individual accounts to households.
-- Adult/child designation is separate from management role.
-- A household can have one owner and one additional manager.
-- ------------------------------------------------------------

create table public.household_memberships (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,

  member_type text not null
    check (member_type in ('adult', 'child')),

  role text not null default 'member'
    check (role in ('owner', 'manager', 'member')),

  joined_at timestamptz not null default now(),

  constraint unique_household_user
    unique (household_id, user_id),

  constraint managers_must_be_adults
    check (
      role not in ('owner', 'manager')
      or member_type = 'adult'
    )
);

-- Only one owner membership per household.
create unique index one_owner_per_household
  on public.household_memberships (household_id)
  where role = 'owner';

-- Only one additional manager per household.
create unique index one_manager_per_household
  on public.household_memberships (household_id)
  where role = 'manager';

create index household_memberships_user_id_idx
  on public.household_memberships (user_id);


-- ------------------------------------------------------------
-- 4. MEMBER PERMISSIONS
-- Individual permissions can be configured for each member.
-- Permission keys can be expanded as Hearthside grows.
-- ------------------------------------------------------------

create table public.member_permissions (
  household_id uuid not null,
  member_user_id uuid not null,
  permission_key text not null,
  is_allowed boolean not null default false,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),

  primary key (household_id, member_user_id, permission_key),

  foreign key (household_id, member_user_id)
    references public.household_memberships(household_id, user_id)
    on delete cascade
);


-- ------------------------------------------------------------
-- 5. USER PREFERENCES
-- Personal settings belonging to an individual account.
-- ------------------------------------------------------------

create table public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);


-- ------------------------------------------------------------
-- 6. HOUSEHOLD SETTINGS
-- Shared settings belonging to a household.
-- ------------------------------------------------------------

create table public.household_settings (
  household_id uuid primary key references public.households(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);


-- ------------------------------------------------------------
-- 7. ACCOUNT ENTITLEMENTS
-- Tracks access such as Premium and Founding Tester.
-- This is separate from payment/subscription processing.
-- ------------------------------------------------------------

create table public.account_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,

  entitlement_key text not null
    check (entitlement_key in ('premium', 'founding_tester')),

  status text not null default 'active'
    check (status in ('active', 'revoked')),

  source text not null,
  granted_at timestamptz not null default now(),
  expires_at timestamptz
);

create index account_entitlements_user_id_idx
  on public.account_entitlements (user_id);


-- ------------------------------------------------------------
-- 8. UPDATED_AT TRIGGER
-- Automatically refreshes updated_at when records change.
-- ------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger households_updated_at
  before update on public.households
  for each row execute function public.set_updated_at();

create trigger member_permissions_updated_at
  before update on public.member_permissions
  for each row execute function public.set_updated_at();

create trigger user_preferences_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

create trigger household_settings_updated_at
  before update on public.household_settings
  for each row execute function public.set_updated_at();


-- ------------------------------------------------------------
-- 9. AUTOMATIC PROFILE CREATION
-- Creates a basic profile whenever an account is registered.
-- ------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- ------------------------------------------------------------
-- 10. HOUSEHOLD ACCESS FUNCTIONS
-- These functions allow Row Level Security policies to check
-- membership without creating recursive policy dependencies.
-- ------------------------------------------------------------

create or replace function public.is_household_member(
  target_household_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.household_memberships hm
    where hm.household_id = target_household_id
      and hm.user_id = (select auth.uid())
  );
$$;

create or replace function public.is_household_manager(
  target_household_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.household_memberships hm
    where hm.household_id = target_household_id
      and hm.user_id = (select auth.uid())
      and hm.role in ('owner', 'manager')
  );
$$;

revoke all on function public.is_household_member(uuid) from public;
revoke all on function public.is_household_manager(uuid) from public;

grant execute on function public.is_household_member(uuid) to authenticated;
grant execute on function public.is_household_manager(uuid) to authenticated;


-- ------------------------------------------------------------
-- 11. CREATE HOUSEHOLD FUNCTION
-- Creates a household and its owner membership together.
-- This prevents a household from being created without its
-- initial owner membership.
-- ------------------------------------------------------------

create or replace function public.create_household(
  household_name text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_household_id uuid;
  current_user_id uuid;
begin
  current_user_id := auth.uid();

  if current_user_id is null then
    raise exception 'You must be signed in to create a household.';
  end if;

  if household_name is null
     or char_length(trim(household_name)) < 1
     or char_length(trim(household_name)) > 100 then
    raise exception 'Household name must be between 1 and 100 characters.';
  end if;

  insert into public.households (name, owner_user_id)
  values (trim(household_name), current_user_id)
  returning id into new_household_id;

  insert into public.household_memberships (
    household_id,
    user_id,
    member_type,
    role
  )
  values (
    new_household_id,
    current_user_id,
    'adult',
    'owner'
  );

  return new_household_id;
end;
$$;

revoke all on function public.create_household(text) from public;
grant execute on function public.create_household(text) to authenticated;


-- ------------------------------------------------------------
-- 12. ENABLE ROW LEVEL SECURITY
-- Every table is protected by database-level access policies.
-- ------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.households enable row level security;
alter table public.household_memberships enable row level security;
alter table public.member_permissions enable row level security;
alter table public.user_preferences enable row level security;
alter table public.household_settings enable row level security;
alter table public.account_entitlements enable row level security;


-- ------------------------------------------------------------
-- 13. PROFILE POLICIES
-- Users can manage their own profile.
-- Other household members can view basic profile information.
-- ------------------------------------------------------------

create policy "Users can view their own or shared household profiles"
  on public.profiles
  for select
  to authenticated
  using (
    id = (select auth.uid())
    or exists (
      select 1
      from public.household_memberships hm
      where hm.user_id = profiles.id
        and public.is_household_member(hm.household_id)
    )
  );

create policy "Users can update their own profile"
  on public.profiles
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));


-- ------------------------------------------------------------
-- 14. HOUSEHOLD POLICIES
-- Members can view their households.
-- Owners and managers can update household information.
-- Household creation uses the protected function above.
-- ------------------------------------------------------------

create policy "Members can view their households"
  on public.households
  for select
  to authenticated
  using (public.is_household_member(id));

create policy "Managers can update their households"
  on public.households
  for update
  to authenticated
  using (public.is_household_manager(id))
  with check (public.is_household_manager(id));


-- ------------------------------------------------------------
-- 15. MEMBERSHIP POLICIES
-- Household members can view membership information.
-- Membership changes will use controlled server-side actions.
-- ------------------------------------------------------------

create policy "Members can view household memberships"
  on public.household_memberships
  for select
  to authenticated
  using (public.is_household_member(household_id));


-- ------------------------------------------------------------
-- 16. MEMBER PERMISSION POLICIES
-- Members can view their own permissions.
-- Owners and managers can view and manage permissions.
-- ------------------------------------------------------------

create policy "Members can view their own permissions"
  on public.member_permissions
  for select
  to authenticated
  using (
    member_user_id = (select auth.uid())
    or public.is_household_manager(household_id)
  );

create policy "Managers can add member permissions"
  on public.member_permissions
  for insert
  to authenticated
  with check (public.is_household_manager(household_id));

create policy "Managers can update member permissions"
  on public.member_permissions
  for update
  to authenticated
  using (public.is_household_manager(household_id))
  with check (public.is_household_manager(household_id));

create policy "Managers can remove member permissions"
  on public.member_permissions
  for delete
  to authenticated
  using (public.is_household_manager(household_id));


-- ------------------------------------------------------------
-- 17. USER PREFERENCE POLICIES
-- Personal preferences are private to each account.
-- ------------------------------------------------------------

create policy "Users can view their preferences"
  on public.user_preferences
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Users can create their preferences"
  on public.user_preferences
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "Users can update their preferences"
  on public.user_preferences
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Users can delete their preferences"
  on public.user_preferences
  for delete
  to authenticated
  using (user_id = (select auth.uid()));


-- ------------------------------------------------------------
-- 18. HOUSEHOLD SETTINGS POLICIES
-- Members can view shared settings.
-- Owners and managers can change shared settings.
-- ------------------------------------------------------------

create policy "Members can view household settings"
  on public.household_settings
  for select
  to authenticated
  using (public.is_household_member(household_id));

create policy "Managers can create household settings"
  on public.household_settings
  for insert
  to authenticated
  with check (public.is_household_manager(household_id));

create policy "Managers can update household settings"
  on public.household_settings
  for update
  to authenticated
  using (public.is_household_manager(household_id))
  with check (public.is_household_manager(household_id));


-- ------------------------------------------------------------
-- 19. ACCOUNT ENTITLEMENT POLICIES
-- Users can view their own entitlement status.
-- Grants and revocations are reserved for trusted server-side
-- administrative operations.
-- ------------------------------------------------------------

create policy "Users can view their own entitlements"
  on public.account_entitlements
  for select
  to authenticated
  using (user_id = (select auth.uid()));

-- No client-side insert, update, or delete policies are created.
-- ------------------------------------------------------------
-- END OF MIGRATION 001
-- ------------------------------------------------------------
