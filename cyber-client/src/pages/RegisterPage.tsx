import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import shieldArtwork from '../assets/article-zero-day.jpg'
import { getApiErrorMessage } from '../lib/api'
import { useAuth } from '../lib/auth'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BrandMark,
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  KeyIcon,
  LockIcon,
  MailIcon,
  ShieldIcon,
  UserIcon,
} from '../components/Icons'

export function RegisterPage() {
  const { signUp, resendVerificationEmail } = useAuth()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null)
  const [resendMessage, setResendMessage] = useState('')

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const trimmedName = name.trim()
    const trimmedEmail = email.trim()

    if (trimmedName.length < 2) {
      setError('Enter your display name (at least 2 characters).')
      return
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid email address.')
      return
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setError('')
    setLoading(true)

    try {
      await signUp({
        name: trimmedName,
        email: trimmedEmail,
        password,
      })
      setRegisteredEmail(trimmedEmail)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to create account right now.'))
    } finally {
      setLoading(false)
    }
  }

  const handleResend = async () => {
    if (!registeredEmail) return
    setResendMessage('')
    try {
      await resendVerificationEmail(registeredEmail)
      setResendMessage('Verification email re-sent. Check your inbox.')
    } catch (err) {
      setResendMessage(getApiErrorMessage(err, 'Could not resend verification email.'))
    }
  }

  return (
    <div className="login-page">
      <div className="app-grid-bg" aria-hidden="true" />
      <div className="login-ambient-glow" aria-hidden="true" />

      <div className="login-layout">
        <aside className="login-showcase" aria-label="CyberLog registration overview">
          <div className="login-showcase-bg" aria-hidden="true">
            <img src={shieldArtwork} alt="" />
            <div className="login-showcase-scrim" />
          </div>

          <div className="login-showcase-top">
            <Link to="/" className="brand" aria-label="Back to CyberLog home">
              <BrandMark />
              <span>
                CYBER<span className="brand-slash">//</span>LOG
              </span>
            </Link>

            <span className="badge badge-critical">
              <span className="pulse-dot" aria-hidden="true" />
              Open Signup
            </span>
          </div>

          <div className="login-showcase-body reveal">
            <div className="section-eyebrow">Join The Publication</div>
            <h1 className="login-showcase-title">
              Share Your <span className="text-red">Research.</span>
            </h1>
            <p className="login-showcase-copy">
              Write security blogs, break down tools, submit courses and
              recommendations for review, and build your public researcher profile.
            </p>

            <div className="login-security-specs">
              <div className="login-spec-item">
                <ShieldIcon size={16} className="text-red" />
                <div>
                  <div className="login-spec-title">Read &amp; Draft Free</div>
                  <div className="login-spec-sub">Start writing right after signup</div>
                </div>
              </div>
              <div className="login-spec-item">
                <KeyIcon size={16} className="text-red" />
                <div>
                  <div className="login-spec-title">Email Verified</div>
                  <div className="login-spec-sub">Required before publishing live</div>
                </div>
              </div>
            </div>
          </div>

          <div className="login-showcase-foot">
            <span>© 2026 CYBERLOG</span>
            <span>REGISTER // MEMBER</span>
          </div>
        </aside>

        <main className="login-form-side">
          <div className="login-top-nav">
            <Link to="/" className="login-back-link">
              <ArrowLeftIcon size={15} />
              <span>Back to CyberLog</span>
            </Link>
            <span className="mono login-status-code">NEW::USR</span>
          </div>

          <div className="login-card-wrap">
            <div className="login-card bracket-frame reveal">
              {registeredEmail ? (
                <div className="login-success-state" role="status">
                  <div className="login-success-icon" aria-hidden="true">
                    <CheckIcon size={24} />
                  </div>
                  <div className="section-eyebrow">Account Created</div>
                  <h2 className="login-title">Verify Your Email</h2>
                  <p className="login-subtitle">
                    We sent a verification link to{' '}
                    <strong style={{ color: 'var(--steel-white)' }}>
                      {registeredEmail}
                    </strong>
                    . You can browse and draft immediately — verify your email to
                    publish publicly.
                  </p>

                  {resendMessage && (
                    <div className="form-alert form-alert-info" style={{ width: '100%' }}>
                      {resendMessage}
                    </div>
                  )}

                  <div className="login-success-actions">
                    <Link to="/" className="btn btn-primary" style={{ width: '100%' }}>
                      <span>Continue to CyberLog</span>
                      <ArrowRightIcon size={15} />
                    </Link>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      style={{ width: '100%' }}
                      onClick={handleResend}
                    >
                      Resend Verification Email
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="login-card-head">
                    <div className="section-eyebrow">Create Account</div>
                    <h2 className="login-title">Register</h2>
                    <p className="login-subtitle">
                      Create your free CyberLog member account with email and
                      password.
                    </p>
                  </div>

                  <form className="login-form" onSubmit={handleSubmit} noValidate>
                    <div className="form-field">
                      <label htmlFor="reg-name" className="form-label">
                        Display Name
                      </label>
                      <div className="input-shell">
                        <UserIcon size={16} className="input-icon" />
                        <input
                          id="reg-name"
                          type="text"
                          className="cyber-input"
                          placeholder="e.g. Alex Mercer"
                          value={name}
                          onChange={(e) => {
                            setName(e.target.value)
                            if (error) setError('')
                          }}
                          autoComplete="name"
                          required
                        />
                      </div>
                    </div>

                    <div className="form-field">
                      <label htmlFor="reg-email" className="form-label">
                        Email Address
                      </label>
                      <div className="input-shell">
                        <MailIcon size={16} className="input-icon" />
                        <input
                          id="reg-email"
                          type="email"
                          className="cyber-input"
                          placeholder="operator@domain.tld"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value)
                            if (error) setError('')
                          }}
                          autoComplete="email"
                          required
                        />
                      </div>
                    </div>

                    <div className="form-field">
                      <label htmlFor="reg-password" className="form-label">
                        Password
                      </label>
                      <div className="input-shell">
                        <LockIcon size={16} className="input-icon" />
                        <input
                          id="reg-password"
                          type={showPassword ? 'text' : 'password'}
                          className="cyber-input cyber-input-has-action"
                          placeholder="Minimum 8 characters"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value)
                            if (error) setError('')
                          }}
                          autoComplete="new-password"
                          required
                        />
                        <button
                          type="button"
                          className="input-action-btn"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                        </button>
                      </div>
                    </div>

                    <div className="form-field">
                      <label htmlFor="reg-confirm" className="form-label">
                        Confirm Password
                      </label>
                      <div className="input-shell">
                        <LockIcon size={16} className="input-icon" />
                        <input
                          id="reg-confirm"
                          type={showPassword ? 'text' : 'password'}
                          className="cyber-input"
                          placeholder="Re-enter your password"
                          value={confirmPassword}
                          onChange={(e) => {
                            setConfirmPassword(e.target.value)
                            if (error) setError('')
                          }}
                          autoComplete="new-password"
                          required
                        />
                      </div>
                    </div>

                    {error && (
                      <div className="form-alert form-alert-error" role="alert">
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      className="btn btn-primary login-submit"
                      disabled={loading}
                    >
                      <span>{loading ? 'Creating Account...' : 'Create Account'}</span>
                      {!loading && <ArrowRightIcon size={15} />}
                    </button>
                  </form>

                  <p className="login-footer-note">
                    Already have an account?{' '}
                    <Link to="/login" className="text-link">
                      Sign In
                    </Link>
                  </p>
                </>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
