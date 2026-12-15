import { useCallback, useEffect, useMemo, useState } from 'react'
import useAuth from './useAuth.js'
import { getMyMemberships } from '../../data/invitations.js'
import { HouseholdContext } from './HouseholdContext.js'

export function HouseholdProvider({ children }) {
  const { user } = useAuth()
  const [memberships, setMemberships] = useState([])
  const [activeHouseholdId, setActiveHouseholdId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const storageKey = user
    ? `hearthside-active-household-${user.id}`
    : null

  const applyMemberships = useCallback((rows) => {
    setMemberships(rows)

    const savedId = storageKey
      ? localStorage.getItem(storageKey)
      : null

    setActiveHouseholdId((currentId) => {
      if (rows.some((row) => row.household_id === currentId)) {
        return currentId
      }

      if (rows.some((row) => row.household_id === savedId)) {
        return savedId
      }

      return rows[0]?.household_id ?? null
    })
  }, [storageKey])

  const refreshHouseholds = useCallback(async () => {
    if (!user) {
      setMemberships([])
      setActiveHouseholdId(null)
      setLoading(false)
      return []
    }

    setLoading(true)
    setError('')

    try {
      const rows = await getMyMemberships(user.id)
      applyMemberships(rows)
      return rows
    } catch (err) {
      setError(err.message || 'Unable to load your households.')
      throw err
    } finally {
      setLoading(false)
    }
  }, [user, applyMemberships])

  useEffect(() => {
    let active = true

    async function load() {
      if (!user) {
        setMemberships([])
        setActiveHouseholdId(null)
        setLoading(false)
        return
      }

      setLoading(true)
      setError('')

      try {
        const rows = await getMyMemberships(user.id)

        if (active) {
          applyMemberships(rows)
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Unable to load your households.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    load()

    return () => {
      active = false
    }
  }, [user, applyMemberships])

  useEffect(() => {
    if (!storageKey || loading) return

    const isValid = memberships.some(
      (membership) => membership.household_id === activeHouseholdId
    )

    if (isValid) {
      localStorage.setItem(storageKey, activeHouseholdId)
    } else if (!activeHouseholdId) {
      localStorage.removeItem(storageKey)
    }
  }, [activeHouseholdId, memberships, loading, storageKey])

  const selectHousehold = useCallback((householdId) => {
    setActiveHouseholdId(householdId)
  }, [])

  const activeMembership = memberships.find(
    (membership) => membership.household_id === activeHouseholdId
  ) ?? null

  const value = useMemo(() => ({
    memberships,
    activeHouseholdId,
    activeMembership,
    loading,
    error,
    selectHousehold,
    refreshHouseholds,
  }), [
    memberships,
    activeHouseholdId,
    activeMembership,
    loading,
    error,
    selectHousehold,
    refreshHouseholds,
  ])

  return (
    <HouseholdContext.Provider value={value}>
      {children}
    </HouseholdContext.Provider>
  )
}
