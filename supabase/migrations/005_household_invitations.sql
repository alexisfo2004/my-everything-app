-- ============================================================
-- HEARTHSIDE
-- Migration 005: Secure Household Invitations
-- ============================================================

-- Invitation metadata is stored in public.
-- Secret hashes and attempt counters are stored in private.
-- The private schema is not exposed through the Supabase API.

create schema if not exists private;

revoke all on schema private from public, anon, authenticated;

create table public.household_invitations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null
    references public.households(id) on delete cascade,
  invitation_method text not null
    check (invitation_method in ('email', 'link', 'code')),
  recipient_email text,
  member_type text not null
    check (member_type in ('adult', 'child')),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'revoked', 'expired')),
  created_by uuid not null references auth.users(id),
  accepted_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz,

  constraint invitation_expiration_after_creation
    check (expires_at > created_at),

  constraint email_invitation_recipient_check
    check (
      (invitation_method = 'email' and recipient_email is not null)
      or
      (invitation_method <> 'email' and recipient_email is null)
    ),

  constraint invitation_acceptance_check
    check (
      (status = 'accepted' and accepted_by is not null and accepted_at is not null)
      or
      (status <> 'accepted' and accepted_by is null and accepted_at is null)
    ),

  constraint invitation_revocation_check
    check (
      (status = 'revoked' and revoked_at is not null)
      or
      (status <> 'revoked' and revoked_at is null)
    )
);

create index household_invitations_household_idx
  on public.household_invitations (household_id, created_at desc);

create index household_invitations_pending_expiration_idx
  on public.household_invitations (expires_at)
  where status = 'pending';

create table private.household_invitation_secrets (
  invitation_id uuid primary key
    references public.household_invitations(id) on delete cascade,
  token_hash bytea unique,
  code_hash bytea unique,

  constraint invitation_secret_type_check
    check (
      (token_hash is not null and code_hash is null)
      or
      (token_hash is null and code_hash is not null)
    )
);

create table private.household_invitation_code_attempts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null default now(),
  attempts integer not null default 0 check (attempts >= 0)
);

revoke all on table private.household_invitation_secrets
  from public, anon, authenticated;

revoke all on table private.household_invitation_code_attempts
  from public, anon, authenticated;

alter table public.household_invitations enable row level security;

create policy "Managers can view household invitations"
  on public.household_invitations
  for select
  to authenticated
  using (public.is_household_manager(household_id));

revoke all on table public.household_invitations
  from public, anon, authenticated;

grant select (
  id,
  household_id,
  invitation_method,
  recipient_email,
  member_type,
  status,
  created_by,
  accepted_by,
  created_at,
  expires_at,
  accepted_at,
  revoked_at
)
on public.household_invitations to authenticated;


-- ------------------------------------------------------------
-- CREATE INVITATION
-- ------------------------------------------------------------

create or replace function public.create_household_invitation(
  p_household_id uuid,
  p_method text,
  p_member_type text,
  p_recipient_email text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_secret text := '';
  v_random_byte integer;
  v_token_hash bytea;
  v_code_hash bytea;
  v_invitation_id uuid;
  v_email text;
  v_expires_at timestamptz;
begin
  v_user_id := auth.uid();

  if v_user_id is null then
    raise exception 'You must be signed in.';
  end if;

  if p_household_id is null
     or not public.is_household_manager(p_household_id) then
    raise exception 'You cannot invite members to this household.';
  end if;

  if p_method is null or p_method not in ('email', 'link', 'code') then
    raise exception 'Invalid invitation method.';
  end if;

  if p_member_type is null or p_member_type not in ('adult', 'child') then
    raise exception 'Member type must be adult or child.';
  end if;

  if p_method = 'email' then
    v_email := lower(trim(p_recipient_email));

    if v_email is null
       or char_length(v_email) > 320
       or position('@' in v_email) < 2
       or position(' ' in v_email) > 0 then
      raise exception 'A valid recipient email address is required.';
    end if;
  elsif p_recipient_email is not null then
    raise exception 'Email addresses are only used for email invitations.';
  end if;

  if p_method = 'code' then
    -- Generate 12 uniformly distributed decimal digits.
    -- Reject bytes 250-255 to avoid modulo bias.
    while char_length(v_secret) < 12 loop
      v_random_byte := get_byte(extensions.gen_random_bytes(1), 0);

      if v_random_byte < 250 then
        v_secret := v_secret || (v_random_byte % 10)::text;
      end if;
    end loop;

    v_code_hash := extensions.digest(
      convert_to(v_secret, 'UTF8'),
      'sha256'
    );
  else
    v_secret := encode(extensions.gen_random_bytes(32), 'hex');

    v_token_hash := extensions.digest(
      convert_to(v_secret, 'UTF8'),
      'sha256'
    );
  end if;

  v_expires_at := now() + interval '7 days';

  insert into public.household_invitations (
    household_id,
    invitation_method,
    recipient_email,
    member_type,
    created_by,
    expires_at
  )
  values (
    p_household_id,
    p_method,
    v_email,
    p_member_type,
    v_user_id,
    v_expires_at
  )
  returning id into v_invitation_id;

  insert into private.household_invitation_secrets (
    invitation_id,
    token_hash,
    code_hash
  )
  values (
    v_invitation_id,
    v_token_hash,
    v_code_hash
  );

  return jsonb_build_object(
    'invitation_id', v_invitation_id,
    'method', p_method,
    'secret', v_secret,
    'expires_at', v_expires_at
  );
end;
$$;


-- ------------------------------------------------------------
-- ACCEPT INVITATION
-- ------------------------------------------------------------

create or replace function public.accept_household_invitation(
  p_secret text,
  p_method text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_email text;
  v_email_confirmed_at timestamptz;
  v_hash bytea;
  v_invitation public.household_invitations%rowtype;
  v_attempts integer;
begin
  v_user_id := auth.uid();

  if v_user_id is null then
    raise exception 'Sign in before accepting an invitation.';
  end if;

  if p_method is null or p_method not in ('email', 'link', 'code') then
    return jsonb_build_object('success', false, 'message', 'Invalid invitation.');
  end if;

  if p_secret is null
     or char_length(p_secret) < 8
     or char_length(p_secret) > 128 then
    return jsonb_build_object('success', false, 'message', 'Invalid invitation.');
  end if;

  select lower(u.email), u.email_confirmed_at
    into v_email, v_email_confirmed_at
  from auth.users u
  where u.id = v_user_id;

  if p_method = 'email' and v_email_confirmed_at is null then
    return jsonb_build_object(
      'success', false,
      'message', 'Verify your email address before accepting this invitation.'
    );
  end if;

  v_hash := extensions.digest(convert_to(p_secret, 'UTF8'), 'sha256');

  if p_method = 'code' then
    insert into private.household_invitation_code_attempts (
      user_id, window_started_at, attempts
    )
    values (v_user_id, now(), 1)
    on conflict (user_id) do update
      set attempts = case
        when private.household_invitation_code_attempts.window_started_at
             <= now() - interval '15 minutes'
          then 1
        else private.household_invitation_code_attempts.attempts + 1
      end,
      window_started_at = case
        when private.household_invitation_code_attempts.window_started_at
             <= now() - interval '15 minutes'
          then now()
        else private.household_invitation_code_attempts.window_started_at
      end
    returning attempts into v_attempts;

    if v_attempts > 5 then
      return jsonb_build_object(
        'success', false,
        'message', 'Too many code attempts. Try again after 15 minutes.'
      );
    end if;

    select hi.*
      into v_invitation
    from public.household_invitations hi
    join private.household_invitation_secrets s
      on s.invitation_id = hi.id
    where s.code_hash = v_hash
      and hi.invitation_method = 'code'
    for update of hi;
  else
    select hi.*
      into v_invitation
    from public.household_invitations hi
    join private.household_invitation_secrets s
      on s.invitation_id = hi.id
    where s.token_hash = v_hash
      and hi.invitation_method = p_method
    for update of hi;
  end if;

  if not found then
    return jsonb_build_object('success', false, 'message', 'Invalid invitation.');
  end if;

  if v_invitation.status <> 'pending' then
    return jsonb_build_object(
      'success', false,
      'message', 'This invitation is no longer available.'
    );
  end if;

  if v_invitation.expires_at <= now() then
    update public.household_invitations
    set status = 'expired'
    where id = v_invitation.id;

    return jsonb_build_object(
      'success', false,
      'message', 'This invitation has expired.'
    );
  end if;

  if p_method = 'email'
     and v_invitation.recipient_email is distinct from v_email then
    return jsonb_build_object(
      'success', false,
      'message', 'This invitation was sent to a different email address.'
    );
  end if;

  if exists (
    select 1
    from public.household_memberships hm
    where hm.household_id = v_invitation.household_id
      and hm.user_id = v_user_id
  ) then
    return jsonb_build_object(
      'success', false,
      'message', 'You are already a member of this household.'
    );
  end if;

  begin
    insert into public.household_memberships (
      household_id,
      user_id,
      member_type,
      role
    )
    values (
      v_invitation.household_id,
      v_user_id,
      v_invitation.member_type,
      'member'
    );
  exception
    when unique_violation then
      return jsonb_build_object(
        'success', false,
        'message', 'You are already a member of this household.'
      );
  end;

  update public.household_invitations
  set
    status = 'accepted',
    accepted_by = v_user_id,
    accepted_at = now()
  where id = v_invitation.id;

  if p_method = 'code' then
    delete from private.household_invitation_code_attempts
    where user_id = v_user_id;
  end if;

  return jsonb_build_object(
    'success', true,
    'household_id', v_invitation.household_id,
    'message', 'You have joined the household.'
  );
end;
$$;


-- ------------------------------------------------------------
-- REVOKE INVITATION
-- ------------------------------------------------------------

create or replace function public.revoke_household_invitation(
  p_invitation_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_household_id uuid;
  v_status text;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.';
  end if;

  select household_id, status
    into v_household_id, v_status
  from public.household_invitations
  where id = p_invitation_id
  for update;

  if v_household_id is null then
    raise exception 'Invitation not found.';
  end if;

  if not public.is_household_manager(v_household_id) then
    raise exception 'You cannot revoke this invitation.';
  end if;

  if v_status <> 'pending' then
    return false;
  end if;

  update public.household_invitations
  set status = 'revoked', revoked_at = now()
  where id = p_invitation_id;

  return true;
end;
$$;


-- ------------------------------------------------------------
-- FUNCTION PERMISSIONS
-- ------------------------------------------------------------

revoke all on function public.create_household_invitation(uuid, text, text, text)
  from public, anon, authenticated;

revoke all on function public.accept_household_invitation(text, text)
  from public, anon, authenticated;

revoke all on function public.revoke_household_invitation(uuid)
  from public, anon, authenticated;

grant execute on function public.create_household_invitation(uuid, text, text, text)
  to authenticated;

grant execute on function public.accept_household_invitation(text, text)
  to authenticated;

grant execute on function public.revoke_household_invitation(uuid)
  to authenticated;

-- ============================================================
-- END OF MIGRATION 005
-- ============================================================
