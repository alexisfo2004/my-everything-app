#!/usr/bin/env bash
# Local-only end-to-end test of the household-invitations Edge Function.
# Uses throwaway users edgetest-*@test.local. Prints no keys or tokens.
set -u
cd "$(dirname "$0")/../.."
DB="docker exec -i supabase_db_my-everything-app psql -U postgres -d postgres -q -At -v ON_ERROR_STOP=1"
eval "$(npx supabase status -o env 2>/dev/null)"
[ -n "${API_URL:-}" ] && [ -n "${ANON_KEY:-}" ] && [ -n "${SERVICE_ROLE_KEY:-}" ] || { echo "ABORT: local keys not found"; exit 1; }
FN="$API_URL/functions/v1/household-invitations"
ORIGIN="http://localhost:5173"
PASSWORD="Et-$(head -c 12 /dev/urandom | od -An -tx1 | tr -d ' \n')-Zz9"
PASS=0; FAIL=0; CODE=""; BODY=""

msg() { python3 -c 'import sys,json
try:
    d=json.load(sys.stdin); print(d.get("error") or d.get("message") or "")
except Exception:
    print("non-JSON body")' <<<"$BODY"; }
jf() { python3 -c 'import sys,json
try:
    print(json.load(sys.stdin).get(sys.argv[1],""))
except Exception:
    print("")' "$1" <<<"$BODY"; }
call() {
  local args=(-s -m 30 -o /tmp/edge_body.txt -w '%{http_code}' -X POST "$FN" -H "Content-Type: application/json" -d "$3")
  [ -n "$1" ] && args+=(-H "Authorization: Bearer $1")
  [ -n "$2" ] && args+=(-H "Origin: $2")
  CODE=$(curl "${args[@]}"); BODY=$(cat /tmp/edge_body.txt)
}
ok() { if [ "$2" = "1" ]; then echo "PASS  $1"; PASS=$((PASS+1)); else echo "FAIL  $1   (HTTP $CODE: $(msg))"; FAIL=$((FAIL+1)); fi; }
mkuser() {
  curl -s -o /dev/null -X POST "$API_URL/auth/v1/admin/users" -H "apikey: $SERVICE_ROLE_KEY" -H "Authorization: Bearer $SERVICE_ROLE_KEY" -H "Content-Type: application/json" -d "{\"email\":\"$1\",\"password\":\"$PASSWORD\",\"email_confirm\":true}"
  local id; id=$($DB -c "select id from auth.users where email='$1'")
  curl -s -o /dev/null -X PUT "$API_URL/auth/v1/admin/users/$id" -H "apikey: $SERVICE_ROLE_KEY" -H "Authorization: Bearer $SERVICE_ROLE_KEY" -H "Content-Type: application/json" -d "{\"password\":\"$PASSWORD\",\"email_confirm\":true}"
  echo "$id"
}
login() { curl -s -X POST "$API_URL/auth/v1/token?grant_type=password" -H "apikey: $ANON_KEY" -H "Content-Type: application/json" -d "{\"email\":\"$1\",\"password\":\"$PASSWORD\"}" | python3 -c 'import sys,json
try:
    print(json.load(sys.stdin).get("access_token",""))
except Exception:
    print("")'; }

echo "--- setup ---"
OID=$(mkuser edgetest-owner@test.local); GID=$(mkuser edgetest-guest@test.local); XID=$(mkuser edgetest-outsider@test.local)
OT=$(login edgetest-owner@test.local); GT=$(login edgetest-guest@test.local); XT=$(login edgetest-outsider@test.local)
[ -n "$OID" ] && [ -n "$GID" ] && [ -n "$XID" ] && [ -n "$OT" ] && [ -n "$GT" ] && [ -n "$XT" ] || { echo "ABORT: could not create or sign in test users"; exit 1; }
HH=$($DB -c "select id from public.households where owner_user_id='$OID' limit 1")
if [ -z "$HH" ]; then
  $DB >/dev/null <<SQL
begin;
select set_config('request.jwt.claims', json_build_object('sub','$OID','role','authenticated')::text, true);
set local role authenticated;
select public.create_household('Edge Test Household');
commit;
SQL
  HH=$($DB -c "select id from public.households where owner_user_id='$OID' limit 1")
fi
[ -n "$HH" ] || { echo "ABORT: could not create test household"; exit 1; }
resetguest() { $DB -c "delete from public.household_memberships where household_id='$HH' and user_id='$GID'; delete from private.household_invitation_code_attempts where user_id='$GID'" >/dev/null; }
resetguest

echo "--- settings check ---"
call "$OT" "$ORIGIN" '{"action":"nope"}'
[ "$CODE" = "400" ] || { echo "ABORT: expected 400 from an allowed origin, got $CODE ($(msg)). Function settings were probably not loaded."; exit 1; }

echo "--- tests ---"
call "" "" '{"action":"create"}';                     ok "E1 no token rejected (401)" "$([ "$CODE" = 401 ] && echo 1)"
call "$OT" "https://evil.example" '{"action":"nope"}'; ok "E2 disallowed origin rejected (403)" "$([ "$CODE" = 403 ] && echo 1)"
HD1=$(curl -s -m 30 -D - -o /dev/null -X POST "$FN" -H "Content-Type: application/json" -H "Authorization: Bearer $OT" -H "Origin: $ORIGIN" -d '{"action":"nope"}'); CODE=$(echo "$HD1" | head -1 | cut -d" " -f2); BODY=""
echo "$HD1" | grep -qi "^access-control-allow-methods: POST, OPTIONS"; ok "E3 allowed origin gets the function CORS headers" "$([ $? = 0 ] && echo 1)"
HD2=$(curl -s -m 30 -D - -o /dev/null -X POST "$FN" -H "Content-Type: application/json" -H "Authorization: Bearer $OT" -H "Origin: https://evil.example" -d '{"action":"nope"}'); CODE=$(echo "$HD2" | head -1 | cut -d" " -f2); BODY=""
echo "$HD2" | grep -qi "^access-control-allow-methods: POST, OPTIONS"; ok "E3b disallowed origin gets no function CORS headers" "$([ $? != 0 ] && echo 1)"

call "$OT" "$ORIGIN" "{\"action\":\"create\",\"householdId\":\"$HH\",\"method\":\"code\",\"memberType\":\"adult\"}"
C1=$(jf invitationCode); ok "E4 owner creates code (12 digits)" "$([ "$CODE" = 200 ] && [[ "$C1" =~ ^[0-9]{12}$ ]] && echo 1)"
call "$GT" "$ORIGIN" "{\"action\":\"accept\",\"secret\":\"$C1\",\"method\":\"code\"}"
ok "E5 guest accepts code" "$([ "$(jf success)" = True ] && echo 1)"
call "$GT" "$ORIGIN" "{\"action\":\"accept\",\"secret\":\"$C1\",\"method\":\"code\"}"
ok "E6 reused code blocked" "$([ "$(jf success)" != True ] && echo 1)"
call "$GT" "$ORIGIN" "{\"action\":\"create\",\"householdId\":\"$HH\",\"method\":\"code\",\"memberType\":\"adult\"}"
ok "E7 plain member cannot invite" "$([ "$CODE" != 200 ] && echo 1)"
call "$XT" "$ORIGIN" "{\"action\":\"create\",\"householdId\":\"$HH\",\"method\":\"code\",\"memberType\":\"adult\"}"
ok "E8 outsider cannot invite" "$([ "$CODE" != 200 ] && echo 1)"
resetguest

call "$OT" "$ORIGIN" "{\"action\":\"create\",\"householdId\":\"$HH\",\"method\":\"link\",\"memberType\":\"adult\"}"
LA_ID=$(jf invitationId); LA_URL=$(jf invitationUrl); LA_TOK="${LA_URL##*token=}"
ok "E9 owner creates link with join URL" "$([ "$CODE" = 200 ] && [[ "$LA_URL" == *"/join-household?token="* ]] && echo 1)"
call "$OT" "$ORIGIN" "{\"action\":\"create\",\"householdId\":\"$HH\",\"method\":\"link\",\"memberType\":\"adult\"}"
LB_TOK="$(jf invitationUrl)"; LB_TOK="${LB_TOK##*token=}"
call "$GT" "$ORIGIN" "{\"action\":\"accept\",\"secret\":\"$LB_TOK\",\"method\":\"link\"}"
ok "E10 guest accepts link" "$([ "$(jf success)" = True ] && echo 1)"
resetguest
call "$OT" "$ORIGIN" "{\"action\":\"revoke\",\"invitationId\":\"$LA_ID\"}"
ok "E11 owner revokes link" "$([ "$CODE" = 200 ] && echo 1)"
call "$GT" "$ORIGIN" "{\"action\":\"accept\",\"secret\":\"$LA_TOK\",\"method\":\"link\"}"
ok "E12 revoked link blocked" "$([ "$(jf success)" != True ] && echo 1)"

call "$OT" "$ORIGIN" "{\"action\":\"create\",\"householdId\":\"$HH\",\"method\":\"email\",\"memberType\":\"adult\",\"recipientEmail\":\"not-an-email\"}"
ok "E13 invalid email rejected" "$([ "$CODE" != 200 ] && echo 1)"
call "$OT" "$ORIGIN" "{\"action\":\"create\",\"householdId\":\"$HH\",\"method\":\"email\",\"memberType\":\"adult\",\"recipientEmail\":\"edge-recipient@example.com\"}"
ST=$($DB -c "select status from public.household_invitations where household_id='$HH' and recipient_email='edge-recipient@example.com' order by created_at desc limit 1")
echo "      (email delivery with fake key: HTTP $CODE, invitation status: $ST)"
ok "E14 failed email delivery revokes invitation (service-role cleanup)" "$([ "$CODE" = 502 ] && [ "$ST" = revoked ] && echo 1)"

resetguest
echo "--- RESULT: $PASS passed, $FAIL failed ---"
