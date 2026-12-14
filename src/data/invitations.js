import { supabase } from './supabase'

export async function getMyMemberships() {
  const { data, error } = await supabase
    .from('household_memberships')
    .select('household_id, role, member_type, households ( id, name )')

  if (error) {
    throw error
  }

  return data ?? []
}

export async function createCodeInvitation(householdId, memberType = 'adult') {
  const { data, error } = await supabase.rpc('create_household_invitation', {
    p_household_id: householdId,
    p_method: 'code',
    p_member_type: memberType,
    p_recipient_email: null,
  })

  if (error) {
    throw error
  }

  return data
}

export async function acceptInvitationCode(code) {
  const { data, error } = await supabase.rpc('accept_household_invitation', {
    p_secret: code,
    p_method: 'code',
  })

  if (error) {
    throw error
  }

  return data
}

export async function listHouseholdInvitations(householdId) {
  const { data, error } = await supabase
    .from('household_invitations')
    .select('id, invitation_method, member_type, status, created_at, expires_at, recipient_email')
    .eq('household_id', householdId)
    .order('created_at', { ascending: false })

  if (error) {
    throw error
  }

  return data ?? []
}

export async function revokeInvitation(invitationId) {
  const { data, error } = await supabase.rpc('revoke_household_invitation', {
    p_invitation_id: invitationId,
  })

  if (error) {
    throw error
  }

  return data
}
