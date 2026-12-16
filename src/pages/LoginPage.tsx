import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { ApiError } from '../api'
import { useAuth } from '../auth'

export function LoginPage() {
  const { user, login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to="/" replace />

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextEmail = email.trim()
    if (!nextEmail.includes('@') || !nextEmail.includes('.')) {
      setError('Enter the email you use to sign in.')
      return
    }
    if (!password) {
      setError('Enter your password.')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await login(nextEmail, password)
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : 'Sign-in failed. Try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="login">
      <section className="login-brand">
        <p className="mark-row">
          <span className="mark" aria-hidden="true">
            <svg viewBox="0 0 48 48">
              <path d="M8 40V22a16 16 0 0 1 32 0v18" fill="none" stroke="currentColor" strokeWidth="3" />
              <path d="M18 40V26a6 6 0 0 1 12 0v14" fill="none" stroke="currentColor" strokeWidth="3" />
            </svg>
          </span>
          Crowd Management
        </p>
        <h1>Welcome to the Crowd Management System</h1>
        <p className="lede">
          One view for how full a venue is, how long people stay, who is still inside, and where movement needs attention.
        </p>
        <ul>
          <li>Live occupancy, footfall, and dwell time</li>
          <li>Occupancy and demographic trends</li>
          <li>Entry and exit records, updated as people move</li>
        </ul>
      </section>

      <section className="login-panel">
        <form className="login-card" onSubmit={onSubmit} noValidate>
          <h2>Sign in</h2>
          <p>Use your venue account to open the operations dashboard.</p>

          <label htmlFor="email">Email</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            inputMode="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'login-error' : undefined}
            placeholder="name@company.com"
          />

          <label htmlFor="password">Password</label>
          <div className="password-field">
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'login-error' : undefined}
            />
            <button
              type="button"
              className="btn-text"
              onClick={() => setShowPassword((current) => !current)}
              aria-pressed={showPassword}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>

          {error ? (
            <p id="login-error" className="form-error" role="alert">
              {error}
            </p>
          ) : null}

          <button className="btn-primary" type="submit" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Continue'}
          </button>
        </form>
      </section>
    </div>
  )
}
