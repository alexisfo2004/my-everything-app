\set ON_ERROR_STOP on
\pset pager off
\pset footer off
select id as owner_id from auth.users where email = 'owner@test.local' \gset
select id as guest_id from auth.users where email = 'guest@test.local' \gset
select id as hh_id from public.households where owner_user_id = :'owner_id' limit 1 \gset
select json_build_object('sub', :'owner_id', 'role', 'authenticated')::text as owner_claims \gset
select json_build_object('sub', :'guest_id', 'role', 'authenticated')::text as guest_claims \gset
begin;
select 'T0 guest email confirmed' as test, case when email_confirmed_at is not null then 'PASS' else 'FAIL not confirmed' end as result from auth.users where id = :'guest_id';
delete from public.household_memberships where household_id = :'hh_id' and user_id = :'guest_id';
delete from private.household_invitation_code_attempts where user_id = :'guest_id';

-- T1 wrong email rejected
select set_config('request.jwt.claims', :'owner_claims', true) as _c \gset
set local role authenticated;
select r->>'secret' as s1 from (select public.create_household_invitation(:'hh_id'::uuid, 'email', 'adult', 'nobody@example.com') as r) x \gset
reset role;
select set_config('request.jwt.claims', :'guest_claims', true) as _c \gset
set local role authenticated;
select 'T1 wrong email rejected' as test, case when r->>'success' = 'false' and r->>'message' like '%different email%' then 'PASS' else 'FAIL ' || r::text end as result from (select public.accept_household_invitation(:'s1', 'email') as r) x;

-- T2 mixed-case email match joins as plain member
reset role;
select set_config('request.jwt.claims', :'owner_claims', true) as _c \gset
set local role authenticated;
select r->>'secret' as s2 from (select public.create_household_invitation(:'hh_id'::uuid, 'email', 'adult', 'Guest@Test.Local') as r) x \gset
reset role;
select set_config('request.jwt.claims', :'guest_claims', true) as _c \gset
set local role authenticated;
select 'T2 email match accepted' as test, case when r->>'success' = 'true' then 'PASS' else 'FAIL ' || r::text end as result from (select public.accept_household_invitation(:'s2', 'email') as r) x;
reset role;
select 'T2b joined as member not manager' as test, case when exists (select 1 from public.household_memberships where household_id = :'hh_id' and user_id = :'guest_id' and role = 'member' and member_type = 'adult') then 'PASS' else 'FAIL' end as result;
delete from public.household_memberships where household_id = :'hh_id' and user_id = :'guest_id';

-- T3 expired code rejected
select set_config('request.jwt.claims', :'owner_claims', true) as _c \gset
set local role authenticated;
select r->>'secret' as s3, r->>'invitation_id' as i3 from (select public.create_household_invitation(:'hh_id'::uuid, 'code', 'adult') as r) x \gset
reset role;
update public.household_invitations set created_at = now() - interval '8 days', expires_at = now() - interval '1 day' where id = :'i3'::uuid;
select set_config('request.jwt.claims', :'guest_claims', true) as _c \gset
set local role authenticated;
select 'T3 expired code rejected' as test, case when r->>'success' = 'false' and r->>'message' like '%expired%' then 'PASS' else 'FAIL ' || r::text end as result from (select public.accept_household_invitation(:'s3', 'code') as r) x;
reset role;
select 'T3b status set to expired' as test, case when status = 'expired' then 'PASS' else 'FAIL ' || status end as result from public.household_invitations where id = :'i3'::uuid;

-- T4 code works once, reuse blocked
select set_config('request.jwt.claims', :'owner_claims', true) as _c \gset
set local role authenticated;
select r->>'secret' as s4 from (select public.create_household_invitation(:'hh_id'::uuid, 'code', 'adult') as r) x \gset
reset role;
select set_config('request.jwt.claims', :'guest_claims', true) as _c \gset
set local role authenticated;
select 'T4 code accepted' as test, case when r->>'success' = 'true' then 'PASS' else 'FAIL ' || r::text end as result from (select public.accept_household_invitation(:'s4', 'code') as r) x;
reset role;
delete from public.household_memberships where household_id = :'hh_id' and user_id = :'guest_id';
select set_config('request.jwt.claims', :'guest_claims', true) as _c \gset
set local role authenticated;
select 'T4b reused code blocked' as test, case when r->>'success' = 'false' and r->>'message' like '%no longer available%' then 'PASS' else 'FAIL ' || r::text end as result from (select public.accept_household_invitation(:'s4', 'code') as r) x;

-- T5 link invitation works
reset role;
select set_config('request.jwt.claims', :'owner_claims', true) as _c \gset
set local role authenticated;
select r->>'secret' as s5 from (select public.create_household_invitation(:'hh_id'::uuid, 'link', 'adult') as r) x \gset
reset role;
select set_config('request.jwt.claims', :'guest_claims', true) as _c \gset
set local role authenticated;
select 'T5 link accepted' as test, case when r->>'success' = 'true' then 'PASS' else 'FAIL ' || r::text end as result from (select public.accept_household_invitation(:'s5', 'link') as r) x;
reset role;
delete from public.household_memberships where household_id = :'hh_id' and user_id = :'guest_id';

-- T6 link token used as a code is rejected
select set_config('request.jwt.claims', :'owner_claims', true) as _c \gset
set local role authenticated;
select r->>'secret' as s6 from (select public.create_household_invitation(:'hh_id'::uuid, 'link', 'adult') as r) x \gset
reset role;
select set_config('request.jwt.claims', :'guest_claims', true) as _c \gset
set local role authenticated;
select 'T6 link token rejected as code' as test, case when r->>'success' = 'false' and r->>'message' like 'Invalid invitation%' then 'PASS' else 'FAIL ' || r::text end as result from (select public.accept_household_invitation(:'s6', 'code') as r) x;

-- T7 revoked code rejected
reset role;
select set_config('request.jwt.claims', :'owner_claims', true) as _c \gset
set local role authenticated;
select r->>'secret' as s7, r->>'invitation_id' as i7 from (select public.create_household_invitation(:'hh_id'::uuid, 'code', 'adult') as r) x \gset
select 'T7 owner revoke returns true' as test, case when public.revoke_household_invitation(:'i7'::uuid) then 'PASS' else 'FAIL' end as result;
reset role;
select set_config('request.jwt.claims', :'guest_claims', true) as _c \gset
set local role authenticated;
select 'T7b revoked code blocked' as test, case when r->>'success' = 'false' and r->>'message' like '%no longer available%' then 'PASS' else 'FAIL ' || r::text end as result from (select public.accept_household_invitation(:'s7', 'code') as r) x;

-- T8 non-manager cannot create or revoke
reset role;
select set_config('request.jwt.claims', :'owner_claims', true) as _c \gset
set local role authenticated;
select r->>'invitation_id' as i8 from (select public.create_household_invitation(:'hh_id'::uuid, 'code', 'adult') as r) x \gset
reset role;
select set_config('app.hh', :'hh_id', true) as _a, set_config('app.inv', :'i8', true) as _b \gset
select set_config('request.jwt.claims', :'guest_claims', true) as _c \gset
set local role authenticated;
do $$
declare ok boolean := false;
begin
  begin
    perform public.create_household_invitation(current_setting('app.hh')::uuid, 'code', 'adult');
  exception when others then
    ok := true;
  end;
  raise notice 'T8a non-member cannot create: %', case when ok then 'PASS' else 'FAIL' end;
end $$;
do $$
declare ok boolean := false; r boolean;
begin
  begin
    r := public.revoke_household_invitation(current_setting('app.inv')::uuid);
    ok := not coalesce(r, false);
  exception when others then
    ok := true;
  end;
  raise notice 'T8b non-manager cannot revoke: %', case when ok then 'PASS' else 'FAIL' end;
end $$;
reset role;
select 'T8c invitation still pending' as test, case when status = 'pending' then 'PASS' else 'FAIL ' || status end as result from public.household_invitations where id = :'i8'::uuid;

-- T9 rate limit: lockout at attempt 6, valid code blocked, recovery after window
delete from private.household_invitation_code_attempts where user_id = :'guest_id';
select set_config('request.jwt.claims', :'owner_claims', true) as _c \gset
set local role authenticated;
select r->>'secret' as s9 from (select public.create_household_invitation(:'hh_id'::uuid, 'code', 'adult') as r) x \gset
reset role;
select set_config('request.jwt.claims', :'guest_claims', true) as _c \gset
set local role authenticated;
do $$
declare i int; r jsonb; first_block int;
begin
  for i in 1..7 loop
    r := public.accept_household_invitation('99999999999' || i::text, 'code');
    if first_block is null and r->>'message' like 'Too many%' then first_block := i; end if;
  end loop;
  raise notice 'T9a lockout starts at attempt 6: %', case when first_block = 6 then 'PASS' else 'FAIL first blocked at ' || coalesce(first_block::text, 'never') end;
end $$;
select 'T9b valid code blocked during lockout' as test, case when r->>'success' = 'false' and r->>'message' like 'Too many%' then 'PASS' else 'FAIL ' || r::text end as result from (select public.accept_household_invitation(:'s9', 'code') as r) x;
reset role;
update private.household_invitation_code_attempts set window_started_at = now() - interval '16 minutes' where user_id = :'guest_id';
select set_config('request.jwt.claims', :'guest_claims', true) as _c \gset
set local role authenticated;
select 'T9c works after window passes' as test, case when r->>'success' = 'true' then 'PASS' else 'FAIL ' || r::text end as result from (select public.accept_household_invitation(:'s9', 'code') as r) x;
reset role;
rollback;
select 'ALL ROLLED BACK - no test data kept' as done;
-- END
