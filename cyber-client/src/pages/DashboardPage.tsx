import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api, getApiErrorMessage } from '../lib/api'
import { useAuth } from '../lib/auth'
import {
  formatContentType,
  type ContentItem,
  type ContentStatus,
} from '../types/content'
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
  const [myItems, setMyItems] = useState<ContentItem[]>([])
  const [statusFilter, setStatusFilter] = useState<'all' | ContentStatus>('all')
  const [itemsError, setItemsError] = useState('')

  useEffect(() => {
    let active = true
    api
      .get<{ items: ContentItem[] }>('/api/v1/me/content')
      .then((res) => {
        if (active) setMyItems(res.data.items)
      })
      .catch((err) => {
        if (active) setItemsError(getApiErrorMessage(err, 'Could not load your posts.'))
      })
    return () => {
      active = false
    }
  }, [])

  const visibleItems =
    statusFilter === 'all'
      ? myItems
      : myItems.filter((item) => item.status === statusFilter)

  const handleDeleteItem = async (id: string) => {
    if (!window.confirm('Delete this entry permanently?')) return
    try {
      await api.delete(`/api/v1/content/${id}`)
      setMyItems((prev) => prev.filter((item) => item.id !== id))
    } catch (err) {
      setItemsError(getApiErrorMessage(err, 'Could not delete item.'))
    }
  }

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

  useEffect(() => {
    if (!user || user.emailVerified) return
    const onFocus = () => {
      void refreshSession()
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [user, refreshSession])

  const handleResendVerification = async () => {
    if (!user?.email) return
    setVerifyMessage('')
    try {
      await resendVerificationEmail(user.email)
      setVerifyMessage('Verification email sent. Check your inbox.')
    } catch (err) {
      const msg = getApiErrorMessage(
        err,
        'Unable to send verification email right now.',
      )
      if (msg.toLowerCase().includes('already verified')) {
        await refreshSession()
        setVerifyMessage('Your email is already verified — account status refreshed.')
        return
      }
      setVerifyMessage(msg)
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

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                {(user?.role === 'moderator' || user?.role === 'admin') && (
                  <Link to="/moderation" className="btn btn-primary btn-sm">
                    Moderation Desk
                  </Link>
                )}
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
            <div className="dashboard-head" style={{ marginBottom: '18px' }}>
              <div>
                <div className="section-eyebrow">Publishing Queue</div>
                <h2 className="profile-section-heading">Drafts &amp; Published Work</h2>
              </div>
              <Link to="/write" className="btn btn-primary btn-sm">
                + Write New
              </Link>
            </div>

            <div className="filter-bar" style={{ marginBottom: '18px' }}>
              {(['all', 'published', 'pending_review', 'draft'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`filter-tab${statusFilter === st ? ' active' : ''}`}
                  onClick={() => setStatusFilter(st)}
                >
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>

            {itemsError && (
              <div className="form-alert form-alert-error" style={{ marginBottom: '14px' }}>
                {itemsError}
              </div>
            )}

            {visibleItems.length === 0 ? (
              <p className="subpage-subtitle">
                No entries in this view yet. Click <strong>+ Write New</strong> to
                compose a blog, tool guide, course, or recommendation.
              </p>
            ) : (
              <div className="dashboard-items-list">
                {visibleItems.map((item) => (
                  <div key={item.id} className="dashboard-item-row">
                    <div className="dashboard-item-info">
                      <div className="tag-row" style={{ marginBottom: '6px' }}>
                        <span className="badge badge-red">
                          {formatContentType(item.type)}
                        </span>
                        <span
                          className={`badge ${
                            item.status === 'published'
                              ? 'badge-silver'
                              : item.status === 'pending_review'
                                ? 'badge-critical'
                                : ''
                          }`}
                        >
                          {item.status.replace('_', ' ')}
                        </span>
                      </div>
                      <Link
                        to={`/posts/${item.slug}`}
                        className="dashboard-item-title"
                      >
                        {item.title}
                      </Link>
                    </div>

                    <div className="dashboard-item-actions">
                      <Link to={`/posts/${item.slug}`} className="btn btn-ghost btn-sm">
                        View
                      </Link>
                      <Link to={`/write/${item.id}`} className="btn btn-ghost btn-sm">
                        Edit
                      </Link>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ color: 'var(--red-bright)' }}
                        onClick={() => void handleDeleteItem(item.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}
