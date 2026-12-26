import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, getApiErrorMessage } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatContentType, safeUrl, type ContentItem } from '../types/content'
import { ArrowLeftIcon, BrandMark } from '../components/Icons'

interface ReportItem {
  id: string
  reporterId: string
  targetType: string
  targetId: string
  reason: string
  details: string | null
  status: string
  createdAt: string
}

type ModTab = 'queue' | 'reports'

export function ModerationPage() {
  const { user } = useAuth()
  const isStaff = user?.role === 'moderator' || user?.role === 'admin'

  const [tab, setTab] = useState<ModTab>('queue')
  const [queue, setQueue] = useState<ContentItem[]>([])
  const [reports, setReports] = useState<ReportItem[]>([])
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  useEffect(() => {
    if (!isStaff) return
    let active = true

    Promise.all([
      api.get<{ items: ContentItem[] }>('/api/v1/moderation/queue'),
      api.get<{ reports: ReportItem[] }>('/api/v1/moderation/reports?status=open'),
    ])
      .then(([queueRes, reportRes]) => {
        if (!active) return
        setQueue(queueRes.data.items)
        setReports(reportRes.data.reports)
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err, 'Failed to load moderation queue.'))
      })

    return () => {
      active = false
    }
  }, [isStaff])

  const handleDecision = async (id: string, decision: 'approve' | 'reject') => {
    setError('')
    setBusyId(id)
    try {
      const note = notes[id]?.trim()
      await api.post(`/api/v1/moderation/content/${id}/decision`, {
        decision,
        ...(note ? { note } : {}),
      })
      setQueue((prev) => prev.filter((item) => item.id !== id))
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to submit decision.'))
    } finally {
      setBusyId(null)
    }
  }

  const handleResolveReport = async (id: string, action: 'resolve' | 'dismiss') => {
    setError('')
    setBusyId(id)
    try {
      const note = notes[id]?.trim()
      await api.post(`/api/v1/moderation/reports/${id}/resolve`, {
        action,
        ...(note ? { note } : {}),
      })
      setReports((prev) => prev.filter((r) => r.id !== id))
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update report status.'))
    } finally {
      setBusyId(null)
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

          <Link to="/dashboard" className="login-back-link">
            <ArrowLeftIcon size={15} />
            <span>Dashboard</span>
          </Link>
        </div>
      </header>

      <main className="container subpage-main">
        <div className="profile-layout">
          {!isStaff ? (
            <div className="subpage-card bracket-frame">
              <div className="section-eyebrow">Restricted Area</div>
              <h1 className="subpage-title">Moderator Access Required</h1>
              <p className="subpage-subtitle" style={{ marginTop: '8px' }}>
                This workspace is restricted to moderators and administrators.
              </p>
              <Link to="/" className="btn btn-primary btn-sm" style={{ marginTop: '18px' }}>
                Return Home
              </Link>
            </div>
          ) : (
            <>
              <section className="subpage-card bracket-frame">
                <div className="section-eyebrow">Moderation Desk</div>
                <h1 className="subpage-title">Review Queue &amp; Reports</h1>
                <p className="subpage-subtitle" style={{ marginTop: '6px' }}>
                  Approve submitted courses/recommendations and resolve user reports.
                  All actions are recorded in the immutable audit log.
                </p>

                <div className="filter-bar" style={{ marginTop: '20px', marginBottom: 0 }}>
                  <button
                    type="button"
                    className={`filter-tab${tab === 'queue' ? ' active' : ''}`}
                    onClick={() => setTab('queue')}
                  >
                    Pending Review ({queue.length})
                  </button>
                  <button
                    type="button"
                    className={`filter-tab${tab === 'reports' ? ' active' : ''}`}
                    onClick={() => setTab('reports')}
                  >
                    Open Reports ({reports.length})
                  </button>
                </div>
              </section>

              {error && (
                <div className="form-alert form-alert-error" role="alert">
                  {error}
                </div>
              )}

              {tab === 'queue' ? (
                <section className="subpage-card">
                  {queue.length === 0 ? (
                    <p className="subpage-subtitle">
                      No courses or recommendations awaiting review.
                    </p>
                  ) : (
                    <div className="dashboard-items-list">
                      {queue.map((item) => {
                        const ext = safeUrl(item.meta.externalUrl)
                        return (
                          <div key={item.id} className="dashboard-item-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                            <div className="dashboard-head" style={{ alignItems: 'center' }}>
                              <div>
                                <div className="tag-row" style={{ marginBottom: '6px' }}>
                                  <span className="badge badge-red">
                                    {formatContentType(item.type)}
                                  </span>
                                  <span className="badge">{item.topic}</span>
                                </div>
                                <Link to={`/posts/${item.slug}`} className="dashboard-item-title">
                                  {item.title}
                                </Link>
                                <p className="subpage-subtitle" style={{ marginTop: '4px' }}>
                                  {item.summary}
                                </p>
                              </div>
                              {ext && (
                                <a
                                  href={ext}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="btn btn-ghost btn-sm"
                                >
                                  Inspect Link
                                </a>
                              )}
                            </div>

                            <div className="explore-search-row" style={{ marginBottom: 0 }}>
                              <input
                                type="text"
                                className="cyber-input cyber-input-plain"
                                placeholder="Optional review note..."
                                value={notes[item.id] ?? ''}
                                onChange={(e) =>
                                  setNotes((prev) => ({
                                    ...prev,
                                    [item.id]: e.target.value,
                                  }))
                                }
                              />
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={busyId === item.id}
                                onClick={() => void handleDecision(item.id, 'approve')}
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                disabled={busyId === item.id}
                                style={{ color: 'var(--red-bright)' }}
                                onClick={() => void handleDecision(item.id, 'reject')}
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </section>
              ) : (
                <section className="subpage-card">
                  {reports.length === 0 ? (
                    <p className="subpage-subtitle">No open reports.</p>
                  ) : (
                    <div className="dashboard-items-list">
                      {reports.map((rep) => (
                        <div key={rep.id} className="dashboard-item-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                          <div>
                            <div className="tag-row" style={{ marginBottom: '6px' }}>
                              <span className="badge badge-critical">{rep.reason.replace(/_/g, ' ')}</span>
                              <span className="badge">{rep.targetType}</span>
                              <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--steel-dim)' }}>
                                {rep.targetId}
                              </span>
                            </div>
                            {rep.details && (
                              <p className="subpage-subtitle">{rep.details}</p>
                            )}
                          </div>

                          <div className="explore-search-row" style={{ marginBottom: 0 }}>
                            <input
                              type="text"
                              className="cyber-input cyber-input-plain"
                              placeholder="Resolution note..."
                              value={notes[rep.id] ?? ''}
                              onChange={(e) =>
                                setNotes((prev) => ({
                                  ...prev,
                                  [rep.id]: e.target.value,
                                }))
                              }
                            />
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={busyId === rep.id}
                              onClick={() => void handleResolveReport(rep.id, 'resolve')}
                            >
                              Resolve
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              disabled={busyId === rep.id}
                              onClick={() => void handleResolveReport(rep.id, 'dismiss')}
                            >
                              Dismiss
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  )
}
