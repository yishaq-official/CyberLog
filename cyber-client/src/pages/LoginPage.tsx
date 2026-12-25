import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import shieldArtwork from '../assets/article-zero-day.jpg'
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
  const [mode, setMode] = useState<AuthMode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [authenticated, setAuthenticated] = useState(false)

  const handleLoginSubmit = (e: FormEvent) => {
    e.preventDefault()
    const trimmedEmail = email.trim()

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid operator email address.')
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

    window.setTimeout(() => {
      setLoading(false)
      setAuthenticated(true)
    }, 650)
  }

  const handleResetSubmit = (e: FormEvent) => {
    e.preventDefault()
    const trimmedEmail = email.trim()

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter the email address associated with your operator account.')
      setNotice('')
      return
    }

    setError('')
    setLoading(true)

    window.setTimeout(() => {
      setLoading(false)
      setNotice(
        `Recovery link staged for ${trimmedEmail}. (Frontend preview — connect cyber-server auth to send mail.)`,
      )
    }, 550)
  }

  const handleProviderNotice = (provider: string) => {
    setError('')
    setNotice(
      `${provider} authentication is ready to wire to cyber-server (Better Auth).`,
    )
  }

  return (
    <div className="login-page">
      <div className="app-grid-bg" aria-hidden="true" />
      <div className="login-ambient-glow" aria-hidden="true" />

      <div className="login-layout">
        {/* Left Brand & Security Visual Panel */}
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
              Access saved dispatches, annotated YARA rule packs, full CVE
              diff archives, and the CyberLog editorial workspace.
            </p>

            <div className="login-security-specs">
              <div className="login-spec-item">
                <ShieldIcon size={16} className="text-red" />
                <div>
                  <div className="login-spec-title">Encrypted Session</div>
                  <div className="login-spec-sub">TLS 1.3 · HttpOnly tokens</div>
                </div>
              </div>
              <div className="login-spec-item">
                <KeyIcon size={16} className="text-red" />
                <div>
                  <div className="login-spec-title">Passkey Ready</div>
                  <div className="login-spec-sub">FIDO2 / WebAuthn compatible</div>
                </div>
              </div>
            </div>
          </div>

          <div className="login-showcase-foot">
            <span>© 2026 CYBERLOG</span>
            <span>AUTH // PORTAL v1.0</span>
          </div>
        </aside>

        {/* Right Authentication Form Panel */}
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
              {authenticated ? (
                <div className="login-success-state" role="status">
                  <div className="login-success-icon" aria-hidden="true">
                    <CheckIcon size={24} />
                  </div>
                  <div className="section-eyebrow">Session Verified</div>
                  <h2 className="login-title">Access Granted</h2>
                  <p className="login-subtitle">
                    Preview authentication succeeded for{' '}
                    <strong style={{ color: 'var(--steel-white)' }}>
                      {email.trim()}
                    </strong>
                    . Connect this form to <code className="inline-code">cyber-server</code>{' '}
                    for live Better Auth sessions.
                  </p>

                  <div className="login-success-actions">
                    <Link to="/" className="btn btn-primary" style={{ width: '100%' }}>
                      <span>Enter CyberLog</span>
                      <ArrowRightIcon size={15} />
                    </Link>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      style={{ width: '100%' }}
                      onClick={() => {
                        setAuthenticated(false)
                        setPassword('')
                      }}
                    >
                      Sign Out Preview
                    </button>
                  </div>
                </div>
              ) : mode === 'reset' ? (
                <>
                  <div className="login-card-head">
                    <div className="section-eyebrow">Key Recovery</div>
                    <h2 className="login-title">Reset Password</h2>
                    <p className="login-subtitle">
                      Enter your registered email and we&apos;ll stage a one-time
                      recovery link.
                    </p>
                  </div>

                  <form className="login-form" onSubmit={handleResetSubmit} noValidate>
                    <div className="form-field">
                      <label htmlFor="reset-email" className="form-label">
                        Operator Email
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
                      <span>{loading ? 'Staging Link...' : 'Send Recovery Link'}</span>
                      {!loading && <ArrowRightIcon size={15} />}
                    </button>
                  </form>

                  <p className="login-footer-note">
                    Remembered your passphrase?{' '}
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
                      Enter your credentials to continue to your CyberLog workspace.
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
                    <span>OR CONTINUE WITH</span>
                  </div>

                  <div className="login-providers">
                    <button
                      type="button"
                      className="provider-btn"
                      onClick={() => handleProviderNotice('Passkey / WebAuthn')}
                    >
                      <KeyIcon size={15} />
                      <span>Passkey</span>
                    </button>
                    <button
                      type="button"
                      className="provider-btn"
                      onClick={() => handleProviderNotice('GitHub SSO')}
                    >
                      <GithubIcon size={15} />
                      <span>GitHub</span>
                    </button>
                  </div>

                  <p className="login-footer-note">
                    Don&apos;t have access yet?{' '}
                    <Link to="/#subscribe" className="text-link">
                      Join the Weekly Brief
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
