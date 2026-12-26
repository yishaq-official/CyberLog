import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api, getApiErrorMessage } from '../lib/api'
import { useAuth } from '../lib/auth'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BrandMark,
  CheckIcon,
  LogOutIcon,
} from '../components/Icons'

interface ProfileResponse {
  profile: {
    id: string
    name: string
    handle: string | null
    bio: string
    specialties: string[]
    links: {
      github?: string
      website?: string
      x?: string
    }
  }
}

export function DashboardPage() {
  const { user, refreshSession, signOut, resendVerificationEmail } = useAuth()

  const [name, setName] = useState(user?.name ?? '')
  const [handle, setHandle] = useState(user?.handle ?? '')
  const [bio, setBio] = useState(user?.bio ?? '')
  const [specialtiesText, setSpecialtiesText] = useState('')
  const [github, setGithub] = useState('')
  const [website, setWebsite] = useState('')
  const [xLink, setXLink] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [verifyMessage, setVerifyMessage] = useState('')

  useEffect(() => {
    if (!user?.handle) return
    let active = true

    api
      .get<{
        author: {
          specialties: string[]
          links: { github?: string; website?: string; x?: string }
        }
      }>(`/api/v1/authors/${encodeURIComponent(user.handle)}`)
      .then((res) => {
        if (!active) return
        setSpecialtiesText(res.data.author.specialties.join(', '))
        setGithub(res.data.author.links.github ?? '')
        setWebsite(res.data.author.links.website ?? '')
        setXLink(res.data.author.links.x ?? '')
      })
      .catch(() => {
        // Leave optional links blank if public lookup fails
      })

    return () => {
      active = false
    }
  }, [user?.handle])

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    const trimmedHandle = handle.trim()
    const specialties = specialtiesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    if (specialties.length > 6) {
      setError('You can list up to 6 specialties.')
      return
    }

    const links: Record<string, string> = {}
    if (github.trim()) links.github = github.trim()
    if (website.trim()) links.website = website.trim()
    if (xLink.trim()) links.x = xLink.trim()

    const payload: Record<string, unknown> = {
      name: name.trim(),
      bio: bio.trim(),
      specialties,
      links,
    }
    if (trimmedHandle) payload.handle = trimmedHandle

    setSaving(true)
    try {
      const res = await api.patch<ProfileResponse>('/api/v1/me/profile', payload)
      setName(res.data.profile.name)
      setHandle(res.data.profile.handle ?? '')
      setBio(res.data.profile.bio)
      setSpecialtiesText(res.data.profile.specialties.join(', '))
      await refreshSession()
      setSuccess('Profile saved.')
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not save profile changes.'))
    } finally {
      setSaving(false)
    }
  }

  const handleResendVerification = async () => {
    if (!user?.email) return
    setVerifyMessage('')
    try {
      await resendVerificationEmail(user.email)
      setVerifyMessage('Verification email sent. Check your inbox.')
    } catch (err) {
      setVerifyMessage(
        getApiErrorMessage(err, 'Unable to send verification email right now.'),
      )
    }
  }

  return (
    <div className="subpage-shell">
      <div className="app-grid-bg" aria-hidden="true" />

      <header className="navbar scrolled">
        <div className="container navbar-inner">
          <Link to="/" className="brand" aria-label="CyberLog home">
            <BrandMark />
            <span>
              CYBER<span className="brand-slash">//</span>LOG
            </span>
          </Link>

          <div className="nav-actions">
            <Link to="/" className="login-back-link">
              <ArrowLeftIcon size={15} />
              <span>Feed</span>
            </Link>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => void signOut()}
            >
              <LogOutIcon size={14} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="container subpage-main">
        <div className="profile-layout">
          <section className="subpage-card bracket-frame">
            <div className="dashboard-head">
              <div>
                <div className="section-eyebrow">Workspace</div>
                <h1 className="subpage-title">Author Dashboard</h1>
                <p className="subpage-subtitle">
                  Signed in as <strong style={{ color: 'var(--steel-white)' }}>{user?.email}</strong>
                  {' · '}
                  <span className="mono text-red">{user?.role.toUpperCase()}</span>
                </p>
              </div>

              {user?.handle && (
                <Link
                  to={`/authors/${encodeURIComponent(user.handle)}`}
                  className="btn btn-ghost btn-sm"
                >
                  <span>View Public Profile</span>
                  <ArrowRightIcon size={14} />
                </Link>
              )}
            </div>

            {user && !user.emailVerified && (
              <div className="verify-banner" role="status">
                <div>
                  <strong style={{ color: 'var(--steel-white)' }}>
                    Email verification required to publish.
                  </strong>{' '}
                  You can browse and edit your profile or save drafts now.
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => void handleResendVerification()}
                >
                  Resend Link
                </button>
              </div>
            )}

            {verifyMessage && (
              <div className="form-alert form-alert-info" style={{ marginTop: '12px' }}>
                {verifyMessage}
              </div>
            )}
          </section>

          <section className="subpage-card">
            <div className="section-eyebrow">Identity</div>
            <h2 className="profile-section-heading">Profile Settings</h2>

            <form className="dashboard-form" onSubmit={handleSave} noValidate>
              <div className="dashboard-form-grid">
                <div className="form-field">
                  <label htmlFor="prof-name" className="form-label">
                    Display Name
                  </label>
                  <input
                    id="prof-name"
                    type="text"
                    className="cyber-input cyber-input-plain"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your display name"
                    maxLength={60}
                    required
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="prof-handle" className="form-label">
                    Public Handle
                  </label>
                  <input
                    id="prof-handle"
                    type="text"
                    className="cyber-input cyber-input-plain"
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    placeholder="e.g. k_vex"
                    maxLength={30}
                  />
                </div>
              </div>

              <div className="form-field">
                <div className="form-label-row">
                  <label htmlFor="prof-bio" className="form-label">
                    Bio
                  </label>
                  <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--steel-dim)' }}>
                    {bio.length}/300
                  </span>
                </div>
                <textarea
                  id="prof-bio"
                  className="cyber-textarea"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Share what you research, break down, or build..."
                  maxLength={300}
                  rows={3}
                />
              </div>

              <div className="form-field">
                <label htmlFor="prof-specialties" className="form-label">
                  Specialties (comma-separated, max 6)
                </label>
                <input
                  id="prof-specialties"
                  type="text"
                  className="cyber-input cyber-input-plain"
                  value={specialtiesText}
                  onChange={(e) => setSpecialtiesText(e.target.value)}
                  placeholder="eBPF, Reverse Engineering, Cloud IAM"
                />
              </div>

              <div className="dashboard-links-grid">
                <div className="form-field">
                  <label htmlFor="prof-github" className="form-label">
                    GitHub URL
                  </label>
                  <input
                    id="prof-github"
                    type="url"
                    className="cyber-input cyber-input-plain"
                    value={github}
                    onChange={(e) => setGithub(e.target.value)}
                    placeholder="https://github.com/handle"
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="prof-website" className="form-label">
                    Website URL
                  </label>
                  <input
                    id="prof-website"
                    type="url"
                    className="cyber-input cyber-input-plain"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://yourdomain.tld"
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="prof-x" className="form-label">
                    X URL
                  </label>
                  <input
                    id="prof-x"
                    type="url"
                    className="cyber-input cyber-input-plain"
                    value={xLink}
                    onChange={(e) => setXLink(e.target.value)}
                    placeholder="https://x.com/handle"
                  />
                </div>
              </div>

              {error && (
                <div className="form-alert form-alert-error" role="alert">
                  {error}
                </div>
              )}

              {success && (
                <div className="form-alert form-alert-info" role="status">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <CheckIcon size={14} className="text-red" />
                    {success}
                  </span>
                </div>
              )}

              <div>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  <span>{saving ? 'Saving...' : 'Save Profile'}</span>
                </button>
              </div>
            </form>
          </section>

          <section className="subpage-card">
            <div className="section-eyebrow">Publishing Queue</div>
            <h2 className="profile-section-heading">Drafts &amp; Published Work</h2>
            <p className="subpage-subtitle" style={{ marginTop: '8px' }}>
              Your blog drafts, pending-review course/recommendation submissions,
              and published dispatches will appear here in Module 3.
            </p>
          </section>
        </div>
      </main>
    </div>
  )
}
