import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import shieldArtwork from '../assets/article-zero-day.jpg'
import { getApiErrorMessage, sanitizeRedirectPath } from '../lib/api'
import { useAuth } from '../lib/auth'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BrandMark,
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  GithubIcon,
  KeyIcon,
  LockIcon,
  MailIcon,
  ShieldIcon,
} from '../components/Icons'

type AuthMode = 'login' | 'reset'

export function LoginPage() {
  const { signIn, requestPasswordReset } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = sanitizeRedirectPath(
    (location.state as { from?: unknown } | null)?.from,
  )

  const [mode, setMode] = useState<AuthMode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const trimmedEmail = email.trim()

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid email address.')
      setNotice('')
      return
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      setNotice('')
      return
    }

    setError('')
    setNotice('')
    setLoading(true)

    try {
      await signIn({
        email: trimmedEmail,
        password,
        rememberMe: remember,
      })
      navigate(redirectTo, { replace: true })
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid email or password.'))
    } finally {
      setLoading(false)
    }
  }

  const handleResetSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const trimmedEmail = email.trim()

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter the email address associated with your account.')
      setNotice('')
      return
    }

    setError('')
    setNotice('')
    setLoading(true)

    try {
      await requestPasswordReset(trimmedEmail)
      setNotice(
        'If an account matches that email, a single-use recovery link has been sent.',
      )
    } catch (err) {
      setError(
        getApiErrorMessage(
          err,
          'Unable to request a recovery link right now. Please try again.',
        ),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      <div className="app-grid-bg" aria-hidden="true" />
      <div className="login-ambient-glow" aria-hidden="true" />

      <div className="login-layout">
        <aside className="login-showcase" aria-label="CyberLog access overview">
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
              Node Active
            </span>
          </div>

          <div className="login-showcase-body reveal">
            <div className="section-eyebrow">Restricted Channel</div>
            <h1 className="login-showcase-title">
              Authenticate To The <span className="text-red">Network.</span>
            </h1>
            <p className="login-showcase-copy">
              Publish write-ups and tool guides, curate course recommendations,
              bookmark research, and manage your CyberLog workspace.
            </p>

            <div className="login-security-specs">
              <div className="login-spec-item">
                <ShieldIcon size={16} className="text-red" />
                <div>
                  <div className="login-spec-title">Encrypted Session</div>
                  <div className="login-spec-sub">HttpOnly cookies · Server revocation</div>
                </div>
              </div>
              <div className="login-spec-item">
                <KeyIcon size={16} className="text-red" />
                <div>
                  <div className="login-spec-title">Verified Publishing</div>
                  <div className="login-spec-sub">Draft instantly · Verify to publish</div>
                </div>
              </div>
            </div>
          </div>

          <div className="login-showcase-foot">
            <span>© 2026 CYBERLOG</span>
            <span>AUTH // PORTAL v1.0</span>
          </div>
        </aside>

        <main className="login-form-side">
          <div className="login-top-nav">
            <Link to="/" className="login-back-link">
              <ArrowLeftIcon size={15} />
              <span>Back to CyberLog</span>
            </Link>
            <span className="mono login-status-code">SEC::200</span>
          </div>

          <div className="login-card-wrap">
            <div className="login-card bracket-frame reveal">
              {mode === 'reset' ? (
                <>
                  <div className="login-card-head">
                    <div className="section-eyebrow">Key Recovery</div>
                    <h2 className="login-title">Reset Password</h2>
                    <p className="login-subtitle">
                      Enter your registered email to receive a single-use
                      recovery link.
                    </p>
                  </div>

                  <form className="login-form" onSubmit={handleResetSubmit} noValidate>
                    <div className="form-field">
                      <label htmlFor="reset-email" className="form-label">
                        Email Address
                      </label>
                      <div className="input-shell">
                        <MailIcon size={16} className="input-icon" />
                        <input
                          id="reset-email"
                          type="email"
                          className="cyber-input"
                          placeholder="operator@domain.tld"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value)
                            if (error) setError('')
                          }}
                          autoComplete="email"
                        />
                      </div>
                    </div>

                    {error && (
                      <div className="form-alert form-alert-error" role="alert">
                        {error}
                      </div>
                    )}

                    {notice && (
                      <div className="form-alert form-alert-info" role="status">
                        {notice}
                      </div>
                    )}

                    <button
                      type="submit"
                      className="btn btn-primary login-submit"
                      disabled={loading}
                    >
                      <span>{loading ? 'Sending Link...' : 'Send Recovery Link'}</span>
                      {!loading && <ArrowRightIcon size={15} />}
                    </button>
                  </form>

                  <p className="login-footer-note">
                    Remembered your password?{' '}
                    <button
                      type="button"
                      className="text-link-btn"
                      onClick={() => {
                        setMode('login')
                        setError('')
                        setNotice('')
                      }}
                    >
                      Return to Sign In
                    </button>
                  </p>
                </>
              ) : (
                <>
                  <div className="login-card-head">
                    <div className="section-eyebrow">Operator Login</div>
                    <h2 className="login-title">Sign In</h2>
                    <p className="login-subtitle">
                      Enter your credentials to continue to your CyberLog
                      workspace.
                    </p>
                  </div>

                  <form className="login-form" onSubmit={handleLoginSubmit} noValidate>
                    <div className="form-field">
                      <label htmlFor="login-email" className="form-label">
                        Email Address
                      </label>
                      <div className="input-shell">
                        <MailIcon size={16} className="input-icon" />
                        <input
                          id="login-email"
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
                      <div className="form-label-row">
                        <label htmlFor="login-password" className="form-label">
                          Password
                        </label>
                        <button
                          type="button"
                          className="text-link-btn"
                          onClick={() => {
                            setMode('reset')
                            setError('')
                            setNotice('')
                          }}
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="input-shell">
                        <LockIcon size={16} className="input-icon" />
                        <input
                          id="login-password"
                          type={showPassword ? 'text' : 'password'}
                          className="cyber-input cyber-input-has-action"
                          placeholder="Enter your password"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value)
                            if (error) setError('')
                          }}
                          autoComplete="current-password"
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

                    <label className="cyber-checkbox">
                      <input
                        type="checkbox"
                        checked={remember}
                        onChange={(e) => setRemember(e.target.checked)}
                      />
                      <span className="cyber-checkbox-box" aria-hidden="true">
                        {remember && <CheckIcon size={11} />}
                      </span>
                      <span>Keep session active on this device</span>
                    </label>

                    {error && (
                      <div className="form-alert form-alert-error" role="alert">
                        {error}
                      </div>
                    )}

                    {notice && (
                      <div className="form-alert form-alert-info" role="status">
                        {notice}
                      </div>
                    )}

                    <button
                      type="submit"
                      className="btn btn-primary login-submit"
                      disabled={loading}
                    >
                      <span>{loading ? 'Verifying Credentials...' : 'Authenticate'}</span>
                      {!loading && <ArrowRightIcon size={15} />}
                    </button>
                  </form>

                  <div className="login-divider">
                    <span>PLANNED IN LATER ITERATION</span>
                  </div>

                  <div className="login-providers">
                    <button
                      type="button"
                      className="provider-btn"
                      disabled
                      title="Passkey / WebAuthn planned for Iteration 5"
                    >
                      <KeyIcon size={15} />
                      <span>Passkey</span>
                    </button>
                    <button
                      type="button"
                      className="provider-btn"
                      disabled
                      title="GitHub OAuth planned for Iteration 5"
                    >
                      <GithubIcon size={15} />
                      <span>GitHub</span>
                    </button>
                  </div>

                  <p className="login-footer-note">
                    New to CyberLog?{' '}
                    <Link to="/register" className="text-link">
                      Create an account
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
