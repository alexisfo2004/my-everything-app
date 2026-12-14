
import { useState } from 'react'
import { supabase } from '../../data/supabase'
import useAuth from '../../shared/contexts/useAuth.js'
import './AuthScreen.css'

export default function ResetPasswordScreen() {
  const { session, authLoading } = useAuth()

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')

    if (password.length < 6) {
      setError('Your password must contain at least 6 characters.')
      return
    }

    if (password !== confirmPassword) {
      setError('Your passwords do not match.')
      return
    }

    setLoading(true)

    try {
      const { error } = await supabase.auth.updateUser({
        password,
      })

      if (error) throw error

      setMessage('Your password has been updated. Returning you to sign in...')

      const { error: signOutError } = await supabase.auth.signOut()

      if (signOutError) throw signOutError

      window.location.replace('/')
    } catch (err) {
      setError(err.message || 'Unable to update your password. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (authLoading) {
    return (
      <main className="auth-page">
        <p>Verifying your password reset link...</p>
      </main>
    )
  }

  if (!session) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <div className="auth-brand">
            <h1>Hearthside</h1>
            <p>A little more organized. A little more at home.</p>
          </div>

          <div className="auth-heading">
            <h2>Reset link unavailable</h2>
            <p>
              This password reset link may have expired or already been used.
              Please request a new one from the sign-in screen.
            </p>
          </div>

          <button
            type="button"
            className="auth-submit"
            onClick={() => window.location.replace('/')}
          >
            Return to Sign In
          </button>
        </section>
      </main>
    )
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand">
          <h1>Hearthside</h1>
          <p>A little more organized. A little more at home.</p>
        </div>

        <div className="auth-heading">
          <h2>Choose a new password</h2>
          <p>Enter and confirm the new password for your account.</p>
        </div>

        <form onSubmit={handleSubmit}>
          <label className="auth-field">
            New password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your new password"
              required
              minLength={6}
              autoComplete="new-password"
            />
          </label>

          <label className="auth-field">
            Confirm new password
            <input
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder="Enter your new password again"
              required
              minLength={6}
              autoComplete="new-password"
            />
          </label>

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          {message && (
            <p className="auth-message" role="status">
              {message}
            </p>
          )}

          <button
            type="submit"
            className="auth-submit"
            disabled={loading}
          >
            {loading ? 'Updating password...' : 'Update Password'}
          </button>
        </form>
      </section>
    </main>
  )
}
