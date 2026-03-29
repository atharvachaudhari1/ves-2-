import { useState, type FormEvent } from 'react'
import { BrandLogo } from '../components/BrandLogo'
import type { SessionUser } from '../lib/authSession'
import { persistSessionUser } from '../lib/authSession'
import './LoginPage.css'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function displayNameFromEmail(email: string) {
  const local = email.split('@')[0] || 'User'
  return local.replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

type LoginPageProps = {
  onSuccess: (user: SessionUser) => void
  onBack: () => void
}

export function LoginPage({ onSuccess, onBack }: LoginPageProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const em = email.trim()
    if (!EMAIL_RE.test(em)) {
      setError('Enter a valid email address.')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    setBusy(true)
    window.setTimeout(() => {
      const user: SessionUser = {
        email: em,
        name: displayNameFromEmail(em),
        at: Date.now(),
      }
      persistSessionUser(user)
      setBusy(false)
      onSuccess(user)
    }, 380)
  }

  return (
    <div className="auth">
      <div className="auth-panel">
        <div className="auth-brand">
          <div className="auth-brand-badge auth-brand-badge--image" aria-hidden>
            <BrandLogo className="auth-brand-badge-img" width={36} height={36} />
          </div>
          <div>
            <div className="auth-brand-text">VerifEye</div>
            <div className="auth-brand-sub">Sign in to continue</div>
          </div>
        </div>

        <h1 className="auth-title">Welcome back</h1>
        <p className="auth-lead">Use your account to open the protection dashboard. This build stores your session in the browser only (no server account).</p>

        <form onSubmit={submit} noValidate>
          <div className="auth-field">
            <label className="auth-label" htmlFor="auth-email">
              Email
            </label>
            <input
              id="auth-email"
              className="auth-input"
              type="email"
              name="email"
              autoComplete="email"
              value={email}
              onChange={(ev) => setEmail(ev.target.value)}
              placeholder="you@example.com"
              disabled={busy}
            />
          </div>
          <div className="auth-field">
            <label className="auth-label" htmlFor="auth-password">
              Password
            </label>
            <input
              id="auth-password"
              className="auth-input"
              type="password"
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={(ev) => setPassword(ev.target.value)}
              placeholder="At least 8 characters"
              disabled={busy}
            />
          </div>

          {error ? (
            <p className="auth-error" role="alert">
              {error}
            </p>
          ) : null}

          <div className="auth-actions">
            <button className="auth-btn auth-btn--primary" type="submit" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
            <button className="auth-btn auth-btn--ghost" type="button" onClick={onBack} disabled={busy}>
              Back
            </button>
          </div>
        </form>

        <p className="auth-hint">
          Demo mode: any valid email and an 8+ character password are accepted. Replace this with your real auth API when
          you connect a backend.
        </p>
      </div>
    </div>
  )
}
