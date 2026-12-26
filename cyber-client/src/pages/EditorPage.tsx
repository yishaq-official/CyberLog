import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, getApiErrorMessage } from '../lib/api'
import { useAuth } from '../lib/auth'
import {
  FALLBACK_TOPICS,
  type ContentItem,
  type ContentType,
  type Difficulty,
  type TopicItem,
} from '../types/content'
import { MarkdownRenderer } from '../components/MarkdownRenderer'
import { ArrowLeftIcon, BrandMark } from '../components/Icons'

const PLATFORMS = ['linux', 'windows', 'macos', 'cross-platform', 'web'] as const

export function EditorPage() {
  const { id } = useParams()
  const isEditing = Boolean(id)
  const navigate = useNavigate()
  const { user, refreshSession } = useAuth()

  const [topics, setTopics] = useState<TopicItem[]>(FALLBACK_TOPICS)
  const [preview, setPreview] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [type, setType] = useState<ContentType>('blog')
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [bodyMarkdown, setBodyMarkdown] = useState('')
  const [topic, setTopic] = useState('offensive')
  const [tagsText, setTagsText] = useState('')
  const [difficulty, setDifficulty] = useState<Difficulty>('intermediate')
  const [coverImageUrl, setCoverImageUrl] = useState('')

  // Type-specific meta fields
  const [cveText, setCveText] = useState('')
  const [toolName, setToolName] = useState('')
  const [license, setLicense] = useState('open-source')
  const [pricingTier, setPricingTier] = useState('free')
  const [platforms, setPlatforms] = useState<string[]>(['linux'])
  const [phase, setPhase] = useState('recon')
  const [repoUrl, setRepoUrl] = useState('')
  const [provider, setProvider] = useState('')
  const [format, setFormat] = useState('lab')
  const [durationHours, setDurationHours] = useState('')
  const [certification, setCertification] = useState('')
  const [externalUrl, setExternalUrl] = useState('')
  const [resourceKind, setResourceKind] = useState('book')
  const [creator, setCreator] = useState('')

  useEffect(() => {
    if (!user || user.emailVerified) return
    const onFocus = () => {
      void refreshSession()
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [user, refreshSession])

  useEffect(() => {
    api
      .get<{ topics: TopicItem[] }>('/api/v1/topics')
      .then((res) => {
        if (res.data.topics.length > 0) setTopics(res.data.topics)
      })
      .catch(() => {
        // Keep fallback topic list cleanly
      })
  }, [])

  useEffect(() => {
    if (!id) return
    let active = true
    api
      .get<{ items: ContentItem[] }>('/api/v1/me/content')
      .then((res) => {
        if (!active) return
        const found = res.data.items.find((entry) => entry.id === id)
        if (!found) {
          setError('Could not load that draft for editing.')
          return
        }
        setType(found.type)
        setTitle(found.title)
        setSummary(found.summary)
        setBodyMarkdown(found.bodyMarkdown)
        setTopic(found.topic)
        setTagsText(found.tags.join(', '))
        setDifficulty(found.difficulty)
        setCoverImageUrl(found.coverImageUrl ?? '')
        const m = found.meta
        if (found.type === 'blog' && Array.isArray(m.cveIds)) {
          setCveText((m.cveIds as string[]).join(', '))
        } else if (found.type === 'tool') {
          setToolName(String(m.toolName ?? ''))
          setLicense(String(m.license ?? 'open-source'))
          setPricingTier(String(m.pricingTier ?? 'free'))
          setPlatforms(Array.isArray(m.platforms) ? (m.platforms as string[]) : ['linux'])
          setPhase(String(m.phase ?? 'recon'))
          setRepoUrl(String(m.repoUrl ?? ''))
        } else if (found.type === 'course') {
          setProvider(String(m.provider ?? ''))
          setFormat(String(m.format ?? 'lab'))
          setPricingTier(String(m.pricingTier ?? 'free'))
          setDurationHours(typeof m.durationHours === 'number' ? String(m.durationHours) : '')
          setCertification(String(m.certification ?? ''))
          setExternalUrl(String(m.externalUrl ?? ''))
        } else if (found.type === 'recommendation') {
          setResourceKind(String(m.resourceKind ?? 'book'))
          setCreator(String(m.creator ?? ''))
          setPricingTier(String(m.pricingTier ?? 'free'))
          setExternalUrl(String(m.externalUrl ?? ''))
        }
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err, 'Failed to load draft.'))
      })

    return () => {
      active = false
    }
  }, [id])

  const buildMeta = (): Record<string, unknown> => {
    if (type === 'blog') {
      const cveIds = cveText
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean)
      return cveIds.length > 0 ? { cveIds } : {}
    }
    if (type === 'tool') {
      return {
        toolName: toolName.trim(),
        license,
        pricingTier,
        platforms,
        phase,
        ...(repoUrl.trim() ? { repoUrl: repoUrl.trim() } : {}),
      }
    }
    if (type === 'course') {
      const hours = Number(durationHours)
      return {
        provider: provider.trim(),
        format,
        pricingTier,
        externalUrl: externalUrl.trim(),
        ...(durationHours.trim() && Number.isFinite(hours) && hours > 0
          ? { durationHours: hours }
          : {}),
        ...(certification.trim() ? { certification: certification.trim() } : {}),
      }
    }
    return {
      resourceKind,
      pricingTier,
      externalUrl: externalUrl.trim(),
      ...(creator.trim() ? { creator: creator.trim() } : {}),
    }
  }

  const togglePlatform = (p: string) => {
    setPlatforms((prev) =>
      prev.includes(p)
        ? prev.length > 1
          ? prev.filter((item) => item !== p)
          : prev
        : [...prev, p],
    )
  }

  const saveContent = async (shouldPublish: boolean) => {
    setError('')
    setNotice('')
    setSaving(true)

    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)

    const common = {
      title: title.trim(),
      summary: summary.trim(),
      bodyMarkdown,
      topic,
      tags,
      difficulty,
      ...(coverImageUrl.trim() ? { coverImageUrl: coverImageUrl.trim() } : { coverImageUrl: null }),
      meta: buildMeta(),
    }

    try {
      let item: ContentItem
      if (id) {
        const res = await api.patch<{ item: ContentItem }>(`/api/v1/content/${id}`, common)
        item = res.data.item
      } else {
        const res = await api.post<{ item: ContentItem }>('/api/v1/content', {
          type,
          ...common,
        })
        item = res.data.item
      }

      if (shouldPublish) {
        const pubRes = await api.post<{ item: ContentItem }>(
          `/api/v1/content/${item.id}/publish`,
        )
        item = pubRes.data.item
      }

      navigate(`/posts/${item.slug}`, { replace: true })
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not save content. Check all fields.'))
    } finally {
      setSaving(false)
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    void saveContent(false)
  }

  const publishLabel =
    type === 'course' || type === 'recommendation' ? 'Submit for Review' : 'Publish Live'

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
            <Link to="/dashboard" className="login-back-link">
              <ArrowLeftIcon size={15} />
              <span>Dashboard</span>
            </Link>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setPreview((prev) => !prev)}
            >
              {preview ? 'Edit Markdown' : 'Live Preview'}
            </button>
          </div>
        </div>
      </header>

      <main className="container subpage-main">
        <form className="profile-layout" onSubmit={handleSubmit} noValidate>
          <section className="subpage-card bracket-frame">
            <div className="section-eyebrow">
              {isEditing ? 'Update Entry' : 'New Entry'}
            </div>
            <h1 className="subpage-title">
              {isEditing ? 'Edit Content' : 'Compose Dispatch'}
            </h1>

            {!user?.emailVerified && (
              <div className="verify-banner">
                <span>
                  Your email is not verified yet — you can save drafts now, and
                  verify in your dashboard to publish live.
                </span>
              </div>
            )}

            <div className="dashboard-form">
              {!isEditing && (
                <div className="filter-bar" style={{ marginBottom: 0 }}>
                  {(['blog', 'tool', 'course', 'recommendation'] as ContentType[]).map(
                    (entryType) => (
                      <button
                        key={entryType}
                        type="button"
                        className={`filter-tab${type === entryType ? ' active' : ''}`}
                        onClick={() => setType(entryType)}
                      >
                        {entryType}
                      </button>
                    ),
                  )}
                </div>
              )}

              <div className="form-field">
                <div className="form-label-row">
                  <label htmlFor="ed-title" className="form-label">
                    Title (min 5 chars)
                  </label>
                  <span className="mono" style={{ fontSize: '0.68rem', color: title.trim().length < 5 ? 'var(--red-bright)' : 'var(--steel-dim)' }}>
                    {title.trim().length}/140
                  </span>
                </div>
                <input
                  id="ed-title"
                  type="text"
                  className="cyber-input cyber-input-plain"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Write a sharp technical headline..."
                  maxLength={140}
                  required
                />
              </div>

              <div className="form-field">
                <div className="form-label-row">
                  <label htmlFor="ed-summary" className="form-label">
                    Summary (20–360 chars)
                  </label>
                  <span className="mono" style={{ fontSize: '0.68rem', color: summary.trim().length < 20 ? 'var(--red-bright)' : 'var(--steel-dim)' }}>
                    {summary.trim().length}/360
                  </span>
                </div>
                <textarea
                  id="ed-summary"
                  className="cyber-textarea"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Concise abstract shown on feeds, search results, and previews..."
                  maxLength={360}
                  rows={2}
                />
              </div>

              <div className="dashboard-links-grid">
                <div className="form-field">
                  <label htmlFor="ed-topic" className="form-label">
                    Topic
                  </label>
                  <select
                    id="ed-topic"
                    className="cyber-input cyber-input-plain"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                  >
                    {topics.map((t) => (
                      <option key={t.slug} value={t.slug}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-field">
                  <label htmlFor="ed-difficulty" className="form-label">
                    Difficulty
                  </label>
                  <select
                    id="ed-difficulty"
                    className="cyber-input cyber-input-plain"
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                  >
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </div>

                <div className="form-field">
                  <label htmlFor="ed-tags" className="form-label">
                    Tags (max 8, comma-separated)
                  </label>
                  <input
                    id="ed-tags"
                    type="text"
                    className="cyber-input cyber-input-plain"
                    value={tagsText}
                    onChange={(e) => setTagsText(e.target.value)}
                    placeholder="ebpf, linux, kernel"
                  />
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="ed-cover" className="form-label">
                  Cover Image URL (optional, https://)
                </label>
                <input
                  id="ed-cover"
                  type="url"
                  className="cyber-input cyber-input-plain"
                  value={coverImageUrl}
                  onChange={(e) => setCoverImageUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>
            </div>
          </section>

          {/* Dynamic Type-Specific Metadata */}
          <section className="subpage-card">
            <div className="section-eyebrow">{type} Metadata</div>
            {type === 'blog' && (
              <div className="form-field">
                <label htmlFor="ed-cve" className="form-label">
                  Referenced CVE IDs (optional, comma-separated)
                </label>
                <input
                  id="ed-cve"
                  type="text"
                  className="cyber-input cyber-input-plain"
                  value={cveText}
                  onChange={(e) => setCveText(e.target.value)}
                  placeholder="CVE-2026-4108"
                />
              </div>
            )}

            {type === 'tool' && (
              <div className="dashboard-form" style={{ marginTop: 0 }}>
                <div className="dashboard-links-grid">
                  <div className="form-field">
                    <label htmlFor="ed-tool-name" className="form-label">Tool Name</label>
                    <input id="ed-tool-name" className="cyber-input cyber-input-plain" value={toolName} onChange={(e) => setToolName(e.target.value)} placeholder="BloodHound CE" />
                  </div>
                  <div className="form-field">
                    <label htmlFor="ed-tool-license" className="form-label">License</label>
                    <select id="ed-tool-license" className="cyber-input cyber-input-plain" value={license} onChange={(e) => setLicense(e.target.value)}>
                      <option value="open-source">Open Source</option>
                      <option value="free">Free</option>
                      <option value="commercial">Commercial</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label htmlFor="ed-tool-phase" className="form-label">Phase</label>
                    <select id="ed-tool-phase" className="cyber-input cyber-input-plain" value={phase} onChange={(e) => setPhase(e.target.value)}>
                      <option value="recon">Recon</option>
                      <option value="exploitation">Exploitation</option>
                      <option value="reversing">Reversing</option>
                      <option value="detection">Detection</option>
                      <option value="forensics">Forensics</option>
                      <option value="cloud">Cloud</option>
                      <option value="hardening">Hardening</option>
                    </select>
                  </div>
                </div>
                <div className="dashboard-form-grid">
                  <div className="form-field">
                    <label htmlFor="ed-tool-price" className="form-label">Pricing Tier</label>
                    <select id="ed-tool-price" className="cyber-input cyber-input-plain" value={pricingTier} onChange={(e) => setPricingTier(e.target.value)}>
                      <option value="free">Free</option>
                      <option value="freemium">Freemium</option>
                      <option value="paid">Paid</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label htmlFor="ed-tool-repo" className="form-label">Repository URL (optional)</label>
                    <input id="ed-tool-repo" type="url" className="cyber-input cyber-input-plain" value={repoUrl} onChange={(e) => setRepoUrl(e.target.value)} placeholder="https://github.com/..." />
                  </div>
                </div>
                <div className="form-field">
                  <span className="form-label">Platforms</span>
                  <div className="filter-bar" style={{ marginBottom: 0 }}>
                    {PLATFORMS.map((p) => (
                      <button
                        key={p}
                        type="button"
                        className={`filter-tab${platforms.includes(p) ? ' active' : ''}`}
                        onClick={() => togglePlatform(p)}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {type === 'course' && (
              <div className="dashboard-form" style={{ marginTop: 0 }}>
                <div className="dashboard-links-grid">
                  <div className="form-field">
                    <label htmlFor="ed-provider" className="form-label">Provider</label>
                    <input id="ed-provider" className="cyber-input cyber-input-plain" value={provider} onChange={(e) => setProvider(e.target.value)} placeholder="PortSwigger / HTB Academy" />
                  </div>
                  <div className="form-field">
                    <label htmlFor="ed-format" className="form-label">Format</label>
                    <select id="ed-format" className="cyber-input cyber-input-plain" value={format} onChange={(e) => setFormat(e.target.value)}>
                      <option value="lab">Lab</option>
                      <option value="video">Video</option>
                      <option value="text">Text</option>
                      <option value="interactive">Interactive</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label htmlFor="ed-course-price" className="form-label">Pricing</label>
                    <select id="ed-course-price" className="cyber-input cyber-input-plain" value={pricingTier} onChange={(e) => setPricingTier(e.target.value)}>
                      <option value="free">Free</option>
                      <option value="freemium">Freemium</option>
                      <option value="paid">Paid</option>
                    </select>
                  </div>
                </div>
                <div className="dashboard-links-grid">
                  <div className="form-field">
                    <label htmlFor="ed-course-url" className="form-label">External Course URL</label>
                    <input id="ed-course-url" type="url" className="cyber-input cyber-input-plain" value={externalUrl} onChange={(e) => setExternalUrl(e.target.value)} placeholder="https://..." required />
                  </div>
                  <div className="form-field">
                    <label htmlFor="ed-hours" className="form-label">Est. Hours (optional)</label>
                    <input id="ed-hours" type="number" min="1" className="cyber-input cyber-input-plain" value={durationHours} onChange={(e) => setDurationHours(e.target.value)} placeholder="24" />
                  </div>
                  <div className="form-field">
                    <label htmlFor="ed-cert" className="form-label">Certification (optional)</label>
                    <input id="ed-cert" className="cyber-input cyber-input-plain" value={certification} onChange={(e) => setCertification(e.target.value)} placeholder="OSCP / BSCP" />
                  </div>
                </div>
              </div>
            )}

            {type === 'recommendation' && (
              <div className="dashboard-links-grid">
                <div className="form-field">
                  <label htmlFor="ed-rec-kind" className="form-label">Resource Kind</label>
                  <select id="ed-rec-kind" className="cyber-input cyber-input-plain" value={resourceKind} onChange={(e) => setResourceKind(e.target.value)}>
                    <option value="book">Book</option>
                    <option value="lab">Lab</option>
                    <option value="ctf">CTF</option>
                    <option value="channel">Channel</option>
                    <option value="podcast">Podcast</option>
                    <option value="cheatsheet">Cheat Sheet</option>
                    <option value="newsletter">Newsletter</option>
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="ed-rec-price" className="form-label">Pricing</label>
                  <select id="ed-rec-price" className="cyber-input cyber-input-plain" value={pricingTier} onChange={(e) => setPricingTier(e.target.value)}>
                    <option value="free">Free</option>
                    <option value="freemium">Freemium</option>
                    <option value="paid">Paid</option>
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="ed-rec-url" className="form-label">External URL</label>
                  <input id="ed-rec-url" type="url" className="cyber-input cyber-input-plain" value={externalUrl} onChange={(e) => setExternalUrl(e.target.value)} placeholder="https://..." required />
                </div>
                <div className="form-field">
                  <label htmlFor="ed-rec-creator" className="form-label">Creator / Author (optional)</label>
                  <input id="ed-rec-creator" className="cyber-input cyber-input-plain" value={creator} onChange={(e) => setCreator(e.target.value)} placeholder="Author or channel name" />
                </div>
              </div>
            )}
          </section>

          {/* Markdown Body & Preview */}
          <section className="subpage-card">
            <div className="form-label-row" style={{ marginBottom: '12px' }}>
              <span className="section-eyebrow" style={{ marginBottom: 0 }}>
                {preview ? 'Rendered Preview (HTML-Escaped)' : 'Markdown Body'}
              </span>
              <span className="mono" style={{ fontSize: '0.68rem', color: bodyMarkdown.trim().length < 40 ? 'var(--red-bright)' : 'var(--steel-dim)' }}>
                {bodyMarkdown.trim().length} chars (min 40) · # headings, lists, `code`, ```fences```, &gt; quotes, [links](https://)
              </span>
            </div>

            {preview ? (
              <div className="editor-preview-box">
                <MarkdownRenderer content={bodyMarkdown || '*Nothing to preview yet.*'} />
              </div>
            ) : (
              <textarea
                aria-label="Markdown body"
                className="cyber-textarea editor-textarea"
                value={bodyMarkdown}
                onChange={(e) => setBodyMarkdown(e.target.value)}
                placeholder={'## Overview\n\nExplain the vulnerability, tool, or takeaway here...\n\n```bash\necho "safe preview"\n```'}
                rows={16}
                required
              />
            )}

            {error && (
              <div className="form-alert form-alert-error" style={{ marginTop: '16px' }} role="alert">
                {error}
              </div>
            )}
            {notice && (
              <div className="form-alert form-alert-info" style={{ marginTop: '16px' }} role="status">
                {notice}
              </div>
            )}

            <div className="editor-actions">
              <button type="submit" className="btn btn-ghost" disabled={saving}>
                {saving ? 'Saving...' : 'Save Draft'}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={saving || !user?.emailVerified}
                title={
                  user?.emailVerified
                    ? undefined
                    : 'Verify your email address before publishing'
                }
                onClick={() => void saveContent(true)}
              >
                {saving ? 'Working...' : publishLabel}
              </button>
            </div>
          </section>
        </form>
      </main>
    </div>
  )
}
