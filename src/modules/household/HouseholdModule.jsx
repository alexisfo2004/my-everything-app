import { useEffect, useState } from 'react'
import useAuth from '../../shared/contexts/useAuth.js'
import {
  buildInviteUrl,
  createCodeInvitation,
  createHousehold,
  createLinkInvitation,
  getMyMemberships,
  listHouseholdInvitations,
  listHouseholdMembers,
  revokeInvitation,
  updateHouseholdMemberType,
  setHouseholdManager,
  removeHouseholdMember,
} from '../../data/invitations.js'
import JoinPanel from './JoinPanel.jsx'
import './household.css'

function roleLabel(role) {
  if (role === 'owner') return 'Owner'
  if (role === 'member') return 'Member'
  return 'Manager'
}

function formatDate(value) {
  return new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export default function HouseholdModule() {
  const { user } = useAuth()
  const [memberships, setMemberships] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [members, setMembers] = useState([])
  const [invitations, setInvitations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [householdName, setHouseholdName] = useState('')
  const [inviteType, setInviteType] = useState('adult')
  const [created, setCreated] = useState(null)
  const [busy, setBusy] = useState(false)

  const current = memberships.find((m) => m.household_id === selectedId) ?? null
  const isManager = Boolean(current) && current.role !== 'member'

  useEffect(() => {
    let active = true
    getMyMemberships(user.id)
      .then((rows) => {
        if (!active) return
        setMemberships(rows)
        setSelectedId((previous) =>
          previous && rows.some((r) => r.household_id === previous)
            ? previous
            : rows[0]?.household_id ?? null,
        )
        setLoading(false)
      })
      .catch((err) => {
        if (!active) return
        setError(err.message ?? 'Unable to load your households.')
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [refreshKey, user.id])

  useEffect(() => {
    if (!selectedId) return undefined
    let active = true
    Promise.all([
      listHouseholdMembers(selectedId),
      isManager ? listHouseholdInvitations(selectedId) : Promise.resolve([]),
    ])
      .then(([memberRows, invitationRows]) => {
        if (!active) return
        setMembers(memberRows)
        setInvitations(invitationRows)
      })
      .catch((err) => {
        if (active) setError(err.message ?? 'Unable to load household details.')
      })
    return () => {
      active = false
    }
  }, [selectedId, isManager, refreshKey])

  const refresh = () => setRefreshKey((key) => key + 1)

  async function run(action) {
    setBusy(true)
    setError('')
    try {
      await action()
      refresh()
    } catch (err) {
      setError(err.message ?? 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  function makeInvitation(method) {
    run(async () => {
      const result =
        method === 'code'
          ? await createCodeInvitation(selectedId, inviteType)
          : await createLinkInvitation(selectedId, inviteType)
      setCreated({
        method,
        value: method === 'code' ? result.secret : buildInviteUrl(result.secret),
        expiresAt: result.expires_at,
      })
    })
  }

  if (loading) {
    return <div className="page-content"><p>Loading your household...</p></div>
  }

  if (!current) {
    return (
      <div className="page-content hh-page">
        <h2>Household</h2>
        {error && <p className="hh-error" role="alert">{error}</p>}
        <section className="hh-card">
          <h3>Create your household</h3>
          <form
            className="hh-row"
            onSubmit={(event) => {
              event.preventDefault()
              run(async () => {
                await createHousehold(householdName.trim())
                setHouseholdName('')
              })
            }}
          >
            <input
              className="hh-input"
              value={householdName}
              onChange={(event) => setHouseholdName(event.target.value)}
              placeholder="e.g. The Smith Family"
              maxLength={100}
            />
            <button className="hh-btn hh-btn-primary" disabled={busy || !householdName.trim()}>
              Create
            </button>
          </form>
        </section>
        <section className="hh-card">
          <h3>Join an existing household</h3>
          <JoinPanel onJoined={refresh} />
        </section>
      </div>
    )
  }

  return (
    <div className="page-content hh-page">
      <h2>{current.households?.name ?? 'Household'}</h2>
      {memberships.length > 1 && (
        <select
          className="hh-input"
          value={selectedId}
          onChange={(event) => {
            setSelectedId(event.target.value)
            setCreated(null)
          }}
        >
          {memberships.map((m) => (
            <option key={m.household_id} value={m.household_id}>
              {m.households?.name ?? 'Household'}
            </option>
          ))}
        </select>
      )}
      {error && <p className="hh-error" role="alert">{error}</p>}

      <section className="hh-card">
        <h3>Members</h3>
        <ul className="hh-list">
          {members.map((m) => (
            <li key={m.user_id} className="hh-list-item">
              <span>
                {m.display_name || 'Household member'}
                {m.user_id === user?.id ? ' (you)' : ''}
              </span>
              <span className="hh-muted">
                {roleLabel(m.role)} · {m.member_type === 'child' ? 'Child' : 'Adult'}
              </span>

              {isManager && m.role === 'member' && (
                <div className="hh-member-actions">
                  <label className="hh-member-type">
                    <span className="hh-muted">Member type</span>
                    <select
                      className="hh-input"
                      value={m.member_type}
                      disabled={busy}
                      onChange={(event) =>
                        run(() => updateHouseholdMemberType(
                          selectedId,
                          m.user_id,
                          event.target.value,
                        ))
                      }
                    >
                      <option value="adult">Adult</option>
                      <option value="child">Child</option>
                    </select>
                  </label>

                  {current.role === 'owner' && m.member_type === 'adult' && (
                    <button
                      className="hh-btn"
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm(
                          `Appoint ${m.display_name || 'this member'} as the additional household manager?`
                        )) {
                          run(() => setHouseholdManager(selectedId, m.user_id, true))
                        }
                      }}
                    >
                      Make manager
                    </button>
                  )}

                  <button
                    className="hh-btn hh-btn-danger"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm(
                        `Remove ${m.display_name || 'this member'} from this household? Their account will not be deleted.`
                      )) {
                        run(() => removeHouseholdMember(selectedId, m.user_id))
                      }
                    }}
                  >
                    Remove member
                  </button>
                </div>
              )}

              {isManager && current.role === 'owner' && m.role === 'manager' && (
                <div className="hh-member-actions">
                  <button
                    className="hh-btn"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm(
                        `Demote ${m.display_name || 'the additional manager'} to a regular member?`
                      )) {
                        run(() => setHouseholdManager(selectedId, m.user_id, false))
                      }
                    }}
                  >
                    Demote manager
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      {isManager && (
        <section className="hh-card">
          <h3>Invite someone</h3>
          <div className="hh-row">
            <select
              className="hh-input"
              value={inviteType}
              onChange={(event) => setInviteType(event.target.value)}
            >
              <option value="adult">Adult</option>
              <option value="child">Child</option>
            </select>
            <button className="hh-btn" disabled={busy} onClick={() => makeInvitation('code')}>
              Create code
            </button>
            <button className="hh-btn" disabled={busy} onClick={() => makeInvitation('link')}>
              Create link
            </button>
          </div>

          {created && (
            <div className="hh-created">
              <p className="hh-muted">
                Copy this now. For security it is shown only once. Expires {formatDate(created.expiresAt)}.
              </p>
              <code className="hh-secret">{created.value}</code>
              <button
                className="hh-btn"
                onClick={() => navigator.clipboard?.writeText(created.value)}
              >
                Copy
              </button>
            </div>
          )}

          <h4>Invitations</h4>
          {invitations.length === 0 ? (
            <p className="hh-muted">No invitations yet.</p>
          ) : (
            <ul className="hh-list">
              {invitations.map((inv) => (
                <li key={inv.id} className="hh-list-item">
                  <span>
                    {inv.invitation_method} · {inv.member_type} · {inv.status}
                  </span>
                  <span className="hh-muted">
                    {inv.status === 'pending' ? `expires ${formatDate(inv.expires_at)}` : formatDate(inv.created_at)}
                  </span>
                  {inv.status === 'pending' && (
                    <button
                      className="hh-btn"
                      disabled={busy}
                      onClick={() => run(() => revokeInvitation(inv.id))}
                    >
                      Revoke
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}
