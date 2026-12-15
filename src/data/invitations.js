import { supabase } from './supabase'

function unwrap({ data, error }) {
  if (error) throw error
  return data
}

export async function getMyMemberships(userId) {
  const data = unwrap(
    await supabase
      .from('household_memberships')
      .select('household_id, role, member_type, households ( id, name )')
      .eq('user_id', userId),
  )
  return data ?? []
}

export async function createHousehold(name) {
  return unwrap(await supabase.rpc('create_household', { household_name: name }))
}

export async function listHouseholdMembers(householdId) {
  const members =
    unwrap(
      await supabase
        .from('household_memberships')
        .select('user_id, role, member_type')
        .eq('household_id', householdId),
    ) ?? []

  if (members.length === 0) return []

  const profiles =
    unwrap(
      await supabase
        .from('profiles')
        .select('id, display_name')
        .in('id', members.map((m) => m.user_id)),
    ) ?? []

  const names = new Map(profiles.map((p) => [p.id, p.display_name]))
  return members.map((m) => ({ ...m, display_name: names.get(m.user_id) ?? null }))
}

function createInvitation(householdId, method, memberType) {
  return supabase
    .rpc('create_household_invitation', {
      p_household_id: householdId,
      p_method: method,
      p_member_type: memberType,
      p_recipient_email: null,
    })
    .then(unwrap)
}

export function createCodeInvitation(householdId, memberType = 'adult') {
  return createInvitation(householdId, 'code', memberType)
}

export function createLinkInvitation(householdId, memberType = 'adult') {
  return createInvitation(householdId, 'link', memberType)
}

export function buildInviteUrl(secret) {
  return `${window.location.origin}/join-household?token=${encodeURIComponent(secret)}`
}

async function accept(secret, method) {
  return unwrap(
    await supabase.rpc('accept_household_invitation', {
      p_secret: secret,
      p_method: method,
    }),
  )
}

export function acceptInvitationCode(code) {
  return accept(code.trim(), 'code')
}

// Shared and emailed links look identical, but the database only accepts a
// token under the method it was created with. A wrong guess returns
// "Invalid invitation" and does not use the invitation up.
export async function acceptInvitationToken(token) {
  const asLink = await accept(token.trim(), 'link')
  if (asLink?.success || asLink?.message !== 'Invalid invitation.') return asLink
  return accept(token.trim(), 'email')
}

export async function listHouseholdInvitations(householdId) {
  const data = unwrap(
    await supabase
      .from('household_invitations')
      .select('id, invitation_method, member_type, status, created_at, expires_at')
      .eq('household_id', householdId)
      .order('created_at', { ascending: false }),
  )
  return data ?? []
}

export async function revokeInvitation(invitationId) {
  return unwrap(
    await supabase.rpc('revoke_household_invitation', {
      p_invitation_id: invitationId,
    }),
  )
}


// Household member management. Authorization is enforced by the database RPCs.
export async function updateHouseholdMemberType(householdId, memberUserId, memberType) {
  return unwrap(await supabase.rpc('update_household_member_type', {
    p_household_id: householdId,
    p_member_user_id: memberUserId,
    p_member_type: memberType,
  }))
}

export async function setHouseholdManager(householdId, memberUserId, makeManager) {
  return unwrap(await supabase.rpc('set_household_manager', {
    p_household_id: householdId,
    p_member_user_id: memberUserId,
    p_make_manager: makeManager,
  }))
}

export async function removeHouseholdMember(householdId, memberUserId) {
  return unwrap(await supabase.rpc('remove_household_member', {
    p_household_id: householdId,
    p_member_user_id: memberUserId,
  }))
}
