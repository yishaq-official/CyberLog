import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, getApiErrorMessage } from '../lib/api'
import { useAuth } from '../lib/auth'
import { ArrowLeftIcon, BrandMark, GithubIcon } from '../components/Icons'

interface PublicAuthor {
  handle: string
  name: string
  bio: string
  image: string | null
  specialties: string[]
  links: {
    github?: string
    website?: string
    x?: string
  }
  joinedAt: string | null
}

function safeExternalUrl(raw?: string): string | null {
  if (!raw) return null
  try {
    const parsed = new URL(raw)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString()
    }
    return null
  } catch {
    return null
  }
}

export function AuthorProfilePage() {
  const { handle = '' } = useParams()
  const { user } = useAuth()
  const [result, setResult] = useState<{
    loadedHandle: string | null
    author: PublicAuthor | null
    error: string
  }>({ loadedHandle: null, author: null, error: '' })

  useEffect(() => {
    let active = true

    api
      .get<{ author: PublicAuthor }>(`/api/v1/authors/${encodeURIComponent(handle)}`)
      .then((res) => {
        if (active) {
          setResult({ loadedHandle: handle, author: res.data.author, error: '' })
        }
      })
      .catch((err) => {
        if (active) {
          setResult({
            loadedHandle: handle,
            author: null,
            error: getApiErrorMessage(err, 'Author profile could not be found.'),
          })
        }
      })

    return () => {
      active = false
    }
  }, [handle])

  const loading = result.loadedHandle !== handle
  const author = loading ? null : result.author
  const error = loading ? '' : result.error

  const isOwnProfile =
    Boolean(user?.handle && author?.handle && user.handle === author.handle)

  const initial = (author?.name || author?.handle || 'A').slice(0, 1).toUpperCase()
  const githubUrl = safeExternalUrl(author?.links.github)
  const websiteUrl = safeExternalUrl(author?.links.website)
  const xUrl = safeExternalUrl(author?.links.x)

  const joinedLabel = author?.joinedAt
    ? new Date(author.joinedAt).toLocaleDateString('en-US', {
        month: 'short',
        year: 'numeric',
      })
    : null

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

          <Link to="/" className="login-back-link">
            <ArrowLeftIcon size={15} />
            <span>Back to Feed</span>
          </Link>
        </div>
      </header>

      <main className="container subpage-main">
        {loading ? (
          <div className="subpage-state" role="status">
            <span className="pulse-dot" aria-hidden="true" />
            <span className="mono">Loading researcher dossier...</span>
          </div>
        ) : !author ? (
          <div className="subpage-card bracket-frame">
            <div className="section-eyebrow">Profile Lookup</div>
            <h1 className="subpage-title">Author Not Found</h1>
            <p className="subpage-subtitle">{error}</p>
            <Link to="/" className="btn btn-primary btn-sm" style={{ marginTop: '18px' }}>
              Return to CyberLog
            </Link>
          </div>
        ) : (
          <div className="profile-layout">
            <section className="subpage-card bracket-frame profile-hero">
              <div className="profile-hero-top">
                <div className="profile-avatar-lg" aria-hidden="true">
                  {initial}
                </div>

                <div className="profile-identity">
                  <div className="section-eyebrow">Researcher Profile</div>
                  <h1 className="subpage-title">{author.name}</h1>
                  <div className="profile-handle-row">
                    <span className="mono text-red">@{author.handle}</span>
                    {joinedLabel && (
                      <span className="mono profile-joined">
                        · Joined {joinedLabel}
                      </span>
                    )}
                  </div>
                </div>

                {isOwnProfile && (
                  <Link to="/dashboard" className="btn btn-ghost btn-sm profile-edit-cta">
                    Edit Profile
                  </Link>
                )}
              </div>

              <p className="profile-bio">
                {author.bio || 'No researcher bio published yet.'}
              </p>

              {author.specialties.length > 0 && (
                <div className="tag-row">
                  {author.specialties.map((item) => (
                    <span key={item} className="tag-chip">
                      #{item}
                    </span>
                  ))}
                </div>
              )}

              {(githubUrl || websiteUrl || xUrl) && (
                <div className="profile-links-row">
                  {githubUrl && (
                    <a
                      href={githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="profile-ext-link"
                    >
                      <GithubIcon size={14} />
                      <span>GitHub</span>
                    </a>
                  )}
                  {websiteUrl && (
                    <a
                      href={websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="profile-ext-link"
                    >
                      <span>Website</span>
                    </a>
                  )}
                  {xUrl && (
                    <a
                      href={xUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="profile-ext-link"
                    >
                      <span>X / Feed</span>
                    </a>
                  )}
                </div>
              )}
            </section>

            <section className="subpage-card">
              <div className="section-eyebrow">Published Work</div>
              <h2 className="profile-section-heading">Dispatches &amp; Guides</h2>
              <p className="subpage-subtitle" style={{ marginTop: '8px' }}>
                Published blogs, tool guides, and approved recommendations from{' '}
                <strong style={{ color: 'var(--steel-white)' }}>@{author.handle}</strong>{' '}
                will appear here once Module 3 (Content &amp; Publishing) goes live.
              </p>
            </section>
          </div>
        )}
      </main>
    </div>
  )
}
