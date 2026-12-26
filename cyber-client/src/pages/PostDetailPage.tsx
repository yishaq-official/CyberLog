import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, getApiErrorMessage } from '../lib/api'
import { useAuth } from '../lib/auth'
import {
  formatContentType,
  safeUrl,
  type ContentItem,
} from '../types/content'
import { MarkdownRenderer } from '../components/MarkdownRenderer'
import { ArrowLeftIcon, ArrowRightIcon, BrandMark } from '../components/Icons'

function ContentMetaCard({ item }: { item: ContentItem }) {
  const m = item.meta
  if (item.type === 'tool') {
    const repo = safeUrl(m.repoUrl)
    const docs = safeUrl(m.docsUrl)
    const platforms = Array.isArray(m.platforms) ? (m.platforms as string[]) : []
    return (
      <div className="content-meta-panel">
        <div className="section-eyebrow">Tool Profile</div>
        <div className="content-meta-grid">
          <div>
            <span className="meta-label">Tool</span>
            <span className="meta-value">{String(m.toolName ?? '—')}</span>
          </div>
          <div>
            <span className="meta-label">License</span>
            <span className="meta-value">{String(m.license ?? '—')}</span>
          </div>
          <div>
            <span className="meta-label">Pricing</span>
            <span className="meta-value">{String(m.pricingTier ?? '—')}</span>
          </div>
          <div>
            <span className="meta-label">Phase</span>
            <span className="meta-value">{String(m.phase ?? '—')}</span>
          </div>
          {platforms.length > 0 && (
            <div>
              <span className="meta-label">Platforms</span>
              <span className="meta-value">{platforms.join(', ')}</span>
            </div>
          )}
        </div>
        {(repo || docs) && (
          <div className="profile-links-row" style={{ marginTop: '14px' }}>
            {repo && (
              <a href={repo} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
                <span>Repository</span>
                <ArrowRightIcon size={13} />
              </a>
            )}
            {docs && (
              <a href={docs} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">
                Documentation
              </a>
            )}
          </div>
        )}
      </div>
    )
  }

  if (item.type === 'course') {
    const external = safeUrl(m.externalUrl)
    return (
      <div className="content-meta-panel">
        <div className="section-eyebrow">External Course Details</div>
        <div className="content-meta-grid">
          <div>
            <span className="meta-label">Provider</span>
            <span className="meta-value">{String(m.provider ?? '—')}</span>
          </div>
          <div>
            <span className="meta-label">Format</span>
            <span className="meta-value">{String(m.format ?? '—')}</span>
          </div>
          <div>
            <span className="meta-label">Pricing</span>
            <span className="meta-value">{String(m.pricingTier ?? '—')}</span>
          </div>
          {typeof m.durationHours === 'number' && (
            <div>
              <span className="meta-label">Duration</span>
              <span className="meta-value">{m.durationHours} hrs</span>
            </div>
          )}
          {typeof m.certification === 'string' && m.certification && (
            <div>
              <span className="meta-label">Certification</span>
              <span className="meta-value">{m.certification}</span>
            </div>
          )}
        </div>
        {external && (
          <div style={{ marginTop: '16px' }}>
            <a href={external} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
              <span>Open Course</span>
              <ArrowRightIcon size={13} />
            </a>
          </div>
        )}
      </div>
    )
  }

  if (item.type === 'recommendation') {
    const external = safeUrl(m.externalUrl)
    return (
      <div className="content-meta-panel">
        <div className="section-eyebrow">Recommendation Details</div>
        <div className="content-meta-grid">
          <div>
            <span className="meta-label">Kind</span>
            <span className="meta-value">{String(m.resourceKind ?? '—')}</span>
          </div>
          <div>
            <span className="meta-label">Pricing</span>
            <span className="meta-value">{String(m.pricingTier ?? '—')}</span>
          </div>
          {typeof m.creator === 'string' && m.creator && (
            <div>
              <span className="meta-label">Creator</span>
              <span className="meta-value">{m.creator}</span>
            </div>
          )}
        </div>
        {external && (
          <div style={{ marginTop: '16px' }}>
            <a href={external} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
              <span>Visit Resource</span>
              <ArrowRightIcon size={13} />
            </a>
          </div>
        )}
      </div>
    )
  }

  const cveIds = Array.isArray(m.cveIds) ? (m.cveIds as string[]) : []
  if (cveIds.length > 0) {
    return (
      <div className="content-meta-panel">
        <div className="section-eyebrow">Referenced Advisories</div>
        <div className="tag-row">
          {cveIds.map((cve) => (
            <span key={cve} className="badge badge-critical">
              {cve}
            </span>
          ))}
        </div>
      </div>
    )
  }

  return null
}

export function PostDetailPage() {
  const { slug = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [result, setResult] = useState<{
    loadedSlug: string | null
    item: ContentItem | null
    error: string
  }>({ loadedSlug: null, item: null, error: '' })
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [reportReason, setReportReason] = useState('spam')
  const [reportDetails, setReportDetails] = useState('')
  const [reportStatus, setReportStatus] = useState('')

  useEffect(() => {
    let active = true
    api
      .get<{ item: ContentItem }>(`/api/v1/content/${encodeURIComponent(slug)}`)
      .then((res) => {
        if (active) setResult({ loadedSlug: slug, item: res.data.item, error: '' })
      })
      .catch((err) => {
        if (active) {
          setResult({
            loadedSlug: slug,
            item: null,
            error: getApiErrorMessage(err, 'Content could not be found.'),
          })
        }
      })

    return () => {
      active = false
    }
  }, [slug])

  const loading = result.loadedSlug !== slug
  const item = loading ? null : result.item
  const error = loading ? '' : result.error

  const canManage = Boolean(
    user &&
      item &&
      (user.id === item.author.id ||
        user.role === 'moderator' ||
        user.role === 'admin'),
  )

  const handleStatusAction = async (action: 'publish' | 'unpublish') => {
    if (!item) return
    setActionError('')
    setBusy(true)
    try {
      const res = await api.post<{ item: ContentItem }>(
        `/api/v1/content/${item.id}/${action}`,
      )
      setResult({ loadedSlug: slug, item: res.data.item, error: '' })
    } catch (err) {
      setActionError(getApiErrorMessage(err, `Failed to ${action} content.`))
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async () => {
    if (!item || !window.confirm('Delete this post permanently?')) return
    setActionError('')
    setBusy(true)
    try {
      await api.delete(`/api/v1/content/${item.id}`)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Failed to delete content.'))
      setBusy(false)
    }
  }

  const handleReportSubmit = async () => {
    if (!item) return
    setReportStatus('')
    setActionError('')
    try {
      await api.post('/api/v1/reports', {
        targetType: 'content',
        targetId: item.id,
        reason: reportReason,
        ...(reportDetails.trim() ? { details: reportDetails.trim() } : {}),
      })
      setReportStatus('Report submitted for moderator review.')
      setReportDetails('')
      setReportOpen(false)
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Could not submit report.'))
    }
  }

  const coverUrl = safeUrl(item?.coverImageUrl)
  const dateLabel = item?.publishedAt || item?.createdAt
  const formattedDate = dateLabel
    ? new Date(dateLabel).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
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

          <div className="nav-actions">
            <Link to="/" className="login-back-link">
              <ArrowLeftIcon size={15} />
              <span>Feed</span>
            </Link>
            {user && (
              <Link to="/dashboard" className="btn btn-ghost btn-sm">
                Dashboard
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="container subpage-main">
        {loading ? (
          <div className="subpage-state" role="status">
            <span className="pulse-dot" aria-hidden="true" />
            <span className="mono">Decrypting dispatch...</span>
          </div>
        ) : !item ? (
          <div className="subpage-card bracket-frame" style={{ maxWidth: '640px', margin: '0 auto' }}>
            <div className="section-eyebrow">404</div>
            <h1 className="subpage-title">Content Not Found</h1>
            <p className="subpage-subtitle" style={{ marginTop: '8px' }}>
              {error}
            </p>
            <Link to="/" className="btn btn-primary btn-sm" style={{ marginTop: '18px' }}>
              Return to CyberLog
            </Link>
          </div>
        ) : (
          <article className="article-shell">
            {item.status !== 'published' && (
              <div className="verify-banner" style={{ marginTop: 0, marginBottom: '20px' }}>
                <div>
                  <span className="badge badge-critical" style={{ marginRight: '10px' }}>
                    {item.status.replace('_', ' ')}
                  </span>
                  {item.status === 'pending_review'
                    ? 'Awaiting moderator review before appearing publicly.'
                    : 'Private draft — visible only to you and moderators.'}
                </div>
              </div>
            )}

            {canManage && (
              <div className="article-owner-bar">
                <Link to={`/write/${item.id}`} className="btn btn-ghost btn-sm">
                  Edit
                </Link>
                {item.status === 'published' ? (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={busy}
                    onClick={() => void handleStatusAction('unpublish')}
                  >
                    Unpublish
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={busy}
                    onClick={() => void handleStatusAction('publish')}
                  >
                    {item.type === 'course' || item.type === 'recommendation'
                      ? 'Submit for Review'
                      : 'Publish'}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={busy}
                  onClick={() => void handleDelete()}
                  style={{ color: 'var(--red-bright)', borderColor: 'var(--red-border)' }}
                >
                  Delete
                </button>
              </div>
            )}

            {actionError && (
              <div className="form-alert form-alert-error" style={{ marginBottom: '18px' }}>
                {actionError}
              </div>
            )}

            <header className="article-header">
              <div className="tag-row" style={{ marginBottom: '14px' }}>
                <span className="badge badge-red">{formatContentType(item.type)}</span>
                <span className="badge">{item.topic}</span>
                <span className="badge badge-silver">{item.difficulty}</span>
              </div>

              <h1 className="article-title">{item.title}</h1>
              <p className="article-summary">{item.summary}</p>

              <div className="featured-meta" style={{ marginTop: '18px' }}>
                {item.author.handle ? (
                  <Link
                    to={`/authors/${encodeURIComponent(item.author.handle)}`}
                    className="text-red"
                  >
                    @{item.author.handle}
                  </Link>
                ) : (
                  <span style={{ color: 'var(--steel-white)' }}>{item.author.name}</span>
                )}
                {formattedDate && (
                  <>
                    <span className="text-red">/</span>
                    <span>{formattedDate}</span>
                  </>
                )}
                <span className="text-red">/</span>
                <span>{item.readTimeMinutes} MIN READ</span>
              </div>
            </header>

            {coverUrl && (
              <img src={coverUrl} alt="" className="article-cover" />
            )}

            <ContentMetaCard item={item} />

            <div className="subpage-card article-body-card">
              <MarkdownRenderer content={item.bodyMarkdown} />
            </div>

            {item.tags.length > 0 && (
              <div className="tag-row" style={{ marginTop: '24px' }}>
                {item.tags.map((tag) => (
                  <span key={tag} className="tag-chip">
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {user && item.status === 'published' && (
              <div style={{ marginTop: '28px', paddingTop: '18px', borderTop: '1px solid var(--line-subtle)' }}>
                {reportStatus && (
                  <div className="form-alert form-alert-info" style={{ marginBottom: '12px' }}>
                    {reportStatus}
                  </div>
                )}

                {!reportOpen ? (
                  <button
                    type="button"
                    className="text-link-btn"
                    onClick={() => setReportOpen(true)}
                  >
                    Report this content
                  </button>
                ) : (
                  <div className="subpage-card" style={{ padding: '18px 20px' }}>
                    <div className="section-eyebrow">Report Content</div>
                    <div className="explore-search-row" style={{ marginBottom: '10px' }}>
                      <select
                        className="cyber-input cyber-input-plain"
                        value={reportReason}
                        onChange={(e) => setReportReason(e.target.value)}
                        style={{ maxWidth: '240px' }}
                      >
                        <option value="spam">Spam</option>
                        <option value="malware_or_phishing">Malware or Phishing</option>
                        <option value="harassment">Harassment</option>
                        <option value="plagiarism">Plagiarism</option>
                        <option value="misleading">Misleading</option>
                        <option value="other">Other</option>
                      </select>
                      <input
                        type="text"
                        className="cyber-input cyber-input-plain"
                        placeholder="Optional context..."
                        value={reportDetails}
                        onChange={(e) => setReportDetails(e.target.value)}
                        maxLength={500}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => void handleReportSubmit()}
                      >
                        Submit Report
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setReportOpen(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </article>
        )}
      </main>
    </div>
  )
}
