import { useState } from 'react'
import { acceptInvitationCode, acceptInvitationToken } from '../../data/invitations.js'

export default function JoinPanel({ token = '', onJoined }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function attempt(action) {
    setBusy(true)
    setMessage('')
    try {
      const result = await action()
      if (result?.success) {
        onJoined(result)
      } else {
        setMessage(result?.message ?? 'The invitation could not be accepted.')
      }
    } catch (err) {
      setMessage(err.message ?? 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="hh-join">
      {token && (
        <div className="hh-join-block">
          <p>You have been invited to join a household.</p>
          <button
            type="button"
            className="hh-btn hh-btn-primary"
            disabled={busy}
            onClick={() => attempt(() => acceptInvitationToken(token))}
          >
            Accept invitation
          </button>
        </div>
      )}

      <form
        className="hh-join-block"
        onSubmit={(event) => {
          event.preventDefault()
          attempt(() => acceptInvitationCode(code))
        }}
      >
        <label htmlFor="hh-code">Have an invitation code?</label>
        <div className="hh-row">
          <input
            id="hh-code"
            className="hh-input"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="12-digit code"
            inputMode="numeric"
            autoComplete="off"
          />
          <button type="submit" className="hh-btn" disabled={busy || code.trim().length < 8}>
            Join
          </button>
        </div>
      </form>

      {message && <p className="hh-error" role="alert">{message}</p>}
    </div>
  )
}
