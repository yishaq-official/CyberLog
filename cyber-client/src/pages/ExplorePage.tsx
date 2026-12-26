import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, getApiErrorMessage } from '../lib/api'
import { useAuth } from '../lib/auth'
import {
  FALLBACK_TOPICS,
  formatContentType,
  safeUrl,
  type ContentItem,
  type TopicItem,
} from '../types/content'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BrandMark,
  CloseIcon,
  SearchIcon,
} from '../components/Icons'

const ALLOWED_FILTER_KEYS = [
  'q',
  'type',
  'topic',
  'tags',
  'tagsMode',
  'difficulty',
  'pricingTier',
  'license',
  'platform',
  'phase',
  'format',
  'resourceKind',
  'sort',
] as const

interface PageInfo {
  limit: number
  hasMore: boolean
  nextCursor: string | null
}

type ExploreCard = Omit<ContentItem, 'bodyMarkdown' | 'reviewNote' | 'createdAt' | 'updatedAt'>

export function ExplorePage() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const [topics, setTopics] = useState<TopicItem[]>(FALLBACK_TOPICS)
  const [filtersOpen, setFiltersOpen] = useState(false)

  const [queryInput, setQueryInput] = useState(searchParams.get('q') ?? '')
  const [tagsInput, setTagsInput] = useState(searchParams.get('tags') ?? '')

  const [result, setResult] = useState<{
    key: string
    items: ExploreCard[]
    pageInfo: PageInfo
    error: string
  }>({
    key: '',
    items: [],
    pageInfo: { limit: 12, hasMore: false, nextCursor: null },
    error: '',
  })
  const [loadingMore, setLoadingMore] = useState(false)

  const apiQueryString = useMemo(() => {
    const out = new URLSearchParams()
    for (const key of ALLOWED_FILTER_KEYS) {
      const value = searchParams.get(key)
      if (value && value.trim()) out.set(key, value.trim())
    }
    out.set('limit', '12')
    return out.toString()
  }, [searchParams])

  useEffect(() => {
    api
      .get<{ topics: TopicItem[] }>('/api/v1/topics')
      .then((res) => {
        if (res.data.topics.length > 0) setTopics(res.data.topics)
      })
      .catch(() => {
        // Fallback topics remain active
      })
  }, [])

  useEffect(() => {
    let active = true
    api
      .get<{ items: ExploreCard[]; pageInfo: PageInfo }>(
        `/api/v1/content?${apiQueryString}`,
      )
      .then((res) => {
        if (!active) return
        setResult({
          key: apiQueryString,
          items: res.data.items,
          pageInfo: res.data.pageInfo,
          error: '',
        })
      })
      .catch((err) => {
        if (!active) return
        setResult({
          key: apiQueryString,
          items: [],
          pageInfo: { limit: 12, hasMore: false, nextCursor: null },
          error: getApiErrorMessage(err, 'Could not load discovery feed.'),
        })
      })

    return () => {
      active = false
    }
  }, [apiQueryString])

  const loading = result.key !== apiQueryString
  const items = loading ? [] : result.items
  const error = loading ? '' : result.error

  const activeType = searchParams.get('type') ?? ''
  const activeTopic = searchParams.get('topic') ?? ''
  const activeDifficulty = searchParams.get('difficulty') ?? ''
  const activeSort = searchParams.get('sort') ?? 'latest'
  const activeTagsMode = searchParams.get('tagsMode') ?? 'any'
  const activePricing = searchParams.get('pricingTier') ?? ''
  const activeLicense = searchParams.get('license') ?? ''
  const activePlatform = searchParams.get('platform') ?? ''
  const activePhase = searchParams.get('phase') ?? ''
  const activeFormat = searchParams.get('format') ?? ''
  const activeResourceKind = searchParams.get('resourceKind') ?? ''

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams)
    if (value.trim()) {
      next.set(key, value.trim())
    } else {
      next.delete(key)
    }
    // Clear incompatible type-specific filters when switching content type
    if (key === 'type') {
      next.delete('license')
      next.delete('platform')
      next.delete('phase')
      next.delete('format')
      next.delete('resourceKind')
    }
    setSearchParams(next)
  }

  const resetAll = () => {
    setQueryInput('')
    setTagsInput('')
    setSearchParams(new URLSearchParams())
  }

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault()
    const next = new URLSearchParams(searchParams)
    if (queryInput.trim()) next.set('q', queryInput.trim())
    else next.delete('q')
    if (tagsInput.trim()) next.set('tags', tagsInput.trim())
    else next.delete('tags')
    setSearchParams(next)
  }

  const handleLoadMore = async () => {
    if (!result.pageInfo.nextCursor || loadingMore) return
    setLoadingMore(true)
    try {
      const moreParams = new URLSearchParams(apiQueryString)
      moreParams.set('cursor', result.pageInfo.nextCursor)
      const res = await api.get<{ items: ExploreCard[]; pageInfo: PageInfo }>(
        `/api/v1/content?${moreParams.toString()}`,
      )
      setResult((prev) => ({
        ...prev,
        items: [...prev.items, ...res.data.items],
        pageInfo: res.data.pageInfo,
      }))
    } catch (err) {
      setResult((prev) => ({
        ...prev,
        error: getApiErrorMessage(err, 'Could not load more items.'),
      }))
    } finally {
      setLoadingMore(false)
    }
  }

  const activeChips: Array<{ key: string; label: string }> = []
  for (const key of ALLOWED_FILTER_KEYS) {
    if (key === 'sort' && activeSort === 'latest') continue
    if (key === 'tagsMode' && activeTagsMode === 'any') continue
    const val = searchParams.get(key)
    if (val) activeChips.push({ key, label: `${key}: ${val}` })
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
              <span>Home</span>
            </Link>
            {user ? (
              <Link to="/write" className="btn btn-primary btn-sm">
                Write
              </Link>
            ) : (
              <Link to="/login" className="btn btn-ghost btn-sm">
                Login
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="container subpage-main">
        <div className="explore-header">
          <div>
            <div className="section-eyebrow">Advanced Discovery</div>
            <h1 className="subpage-title">Explore CyberLog</h1>
            <p className="subpage-subtitle" style={{ marginTop: '6px' }}>
              Filter community blogs, tool guides, external courses, and curated
              recommendations. Every filter combination is shareable by URL.
            </p>
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-sm explore-mobile-toggle"
            onClick={() => setFiltersOpen((prev) => !prev)}
          >
            {filtersOpen ? 'Hide Filters' : 'Show Filters'}
          </button>
        </div>

        <form className="explore-search-row" onSubmit={handleSearchSubmit}>
          <div className="input-shell" style={{ flex: 1 }}>
            <SearchIcon size={16} className="input-icon" />
            <input
              type="text"
              className="cyber-input"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Search titles, tools, tags, or concepts..."
              aria-label="Search query"
            />
          </div>

          <select
            className="cyber-input cyber-input-plain explore-sort-select"
            value={activeSort}
            onChange={(e) => updateParam('sort', e.target.value)}
            aria-label="Sort results"
          >
            <option value="latest">Latest</option>
            <option value="popular">Most Viewed</option>
            <option value="most_bookmarked">Most Bookmarked</option>
            <option value="relevant">Most Relevant</option>
          </select>

          <button type="submit" className="btn btn-primary">
            Apply
          </button>
        </form>

        {activeChips.length > 0 && (
          <div className="explore-chips-row">
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                className="active-filter-chip"
                onClick={() => {
                  if (chip.key === 'q') setQueryInput('')
                  if (chip.key === 'tags') setTagsInput('')
                  updateParam(chip.key, '')
                }}
              >
                <span>{chip.label}</span>
                <CloseIcon size={11} />
              </button>
            ))}
            <button type="button" className="text-link-btn" onClick={resetAll}>
              Reset all
            </button>
          </div>
        )}

        <div className="explore-layout">
          <aside className={`explore-sidebar${filtersOpen ? ' open' : ''}`}>
            <div className="explore-filter-group">
              <span className="form-label">Content Type</span>
              <div className="explore-type-stack">
                {(['', 'blog', 'tool', 'course', 'recommendation'] as const).map(
                  (t) => (
                    <button
                      key={t || 'all'}
                      type="button"
                      className={`filter-tab${activeType === t ? ' active' : ''}`}
                      onClick={() => updateParam('type', t)}
                    >
                      {t ? formatContentType(t) : 'All Types'}
                    </button>
                  ),
                )}
              </div>
            </div>

            <div className="explore-filter-group">
              <label htmlFor="flt-topic" className="form-label">Topic</label>
              <select
                id="flt-topic"
                className="cyber-input cyber-input-plain"
                value={activeTopic}
                onChange={(e) => updateParam('topic', e.target.value)}
              >
                <option value="">All Topics</option>
                {topics.map((t) => (
                  <option key={t.slug} value={t.slug}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="explore-filter-group">
              <label htmlFor="flt-difficulty" className="form-label">Difficulty</label>
              <select
                id="flt-difficulty"
                className="cyber-input cyber-input-plain"
                value={activeDifficulty}
                onChange={(e) => updateParam('difficulty', e.target.value)}
              >
                <option value="">Any Level</option>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>

            <div className="explore-filter-group">
              <label htmlFor="flt-tags" className="form-label">
                Tags (comma-separated)
              </label>
              <input
                id="flt-tags"
                type="text"
                className="cyber-input cyber-input-plain"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                onBlur={() => updateParam('tags', tagsInput)}
                placeholder="ebpf, cloud, linux"
              />
              <select
                className="cyber-input cyber-input-plain"
                value={activeTagsMode}
                onChange={(e) => updateParam('tagsMode', e.target.value)}
                aria-label="Tag matching mode"
                style={{ marginTop: '8px' }}
              >
                <option value="any">Match ANY tag</option>
                <option value="all">Match ALL tags</option>
              </select>
            </div>

            {/* Dynamic type-specific facets */}
            {(activeType === 'tool' ||
              activeType === 'course' ||
              activeType === 'recommendation') && (
              <div className="explore-filter-group">
                <label htmlFor="flt-pricing" className="form-label">Pricing Tier</label>
                <select
                  id="flt-pricing"
                  className="cyber-input cyber-input-plain"
                  value={activePricing}
                  onChange={(e) => updateParam('pricingTier', e.target.value)}
                >
                  <option value="">Any Pricing</option>
                  <option value="free">Free</option>
                  <option value="freemium">Freemium</option>
                  <option value="paid">Paid</option>
                </select>
              </div>
            )}

            {activeType === 'tool' && (
              <>
                <div className="explore-filter-group">
                  <label htmlFor="flt-license" className="form-label">License</label>
                  <select
                    id="flt-license"
                    className="cyber-input cyber-input-plain"
                    value={activeLicense}
                    onChange={(e) => updateParam('license', e.target.value)}
                  >
                    <option value="">Any License</option>
                    <option value="open-source">Open Source</option>
                    <option value="free">Free</option>
                    <option value="commercial">Commercial</option>
                  </select>
                </div>
                <div className="explore-filter-group">
                  <label htmlFor="flt-platform" className="form-label">Platform</label>
                  <select
                    id="flt-platform"
                    className="cyber-input cyber-input-plain"
                    value={activePlatform}
                    onChange={(e) => updateParam('platform', e.target.value)}
                  >
                    <option value="">Any Platform</option>
                    <option value="linux">Linux</option>
                    <option value="windows">Windows</option>
                    <option value="macos">macOS</option>
                    <option value="cross-platform">Cross-Platform</option>
                    <option value="web">Web</option>
                  </select>
                </div>
                <div className="explore-filter-group">
                  <label htmlFor="flt-phase" className="form-label">Phase</label>
                  <select
                    id="flt-phase"
                    className="cyber-input cyber-input-plain"
                    value={activePhase}
                    onChange={(e) => updateParam('phase', e.target.value)}
                  >
                    <option value="">Any Phase</option>
                    <option value="recon">Recon</option>
                    <option value="exploitation">Exploitation</option>
                    <option value="reversing">Reversing</option>
                    <option value="detection">Detection</option>
                    <option value="forensics">Forensics</option>
                    <option value="cloud">Cloud</option>
                    <option value="hardening">Hardening</option>
                  </select>
                </div>
              </>
            )}

            {activeType === 'course' && (
              <div className="explore-filter-group">
                <label htmlFor="flt-format" className="form-label">Course Format</label>
                <select
                  id="flt-format"
                  className="cyber-input cyber-input-plain"
                  value={activeFormat}
                  onChange={(e) => updateParam('format', e.target.value)}
                >
                  <option value="">Any Format</option>
                  <option value="lab">Lab</option>
                  <option value="video">Video</option>
                  <option value="text">Text</option>
                  <option value="interactive">Interactive</option>
                </select>
              </div>
            )}

            {activeType === 'recommendation' && (
              <div className="explore-filter-group">
                <label htmlFor="flt-kind" className="form-label">Resource Kind</label>
                <select
                  id="flt-kind"
                  className="cyber-input cyber-input-plain"
                  value={activeResourceKind}
                  onChange={(e) => updateParam('resourceKind', e.target.value)}
                >
                  <option value="">Any Kind</option>
                  <option value="book">Book</option>
                  <option value="lab">Lab</option>
                  <option value="ctf">CTF</option>
                  <option value="channel">Channel</option>
                  <option value="podcast">Podcast</option>
                  <option value="cheatsheet">Cheat Sheet</option>
                  <option value="newsletter">Newsletter</option>
                </select>
              </div>
            )}

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ width: '100%' }}
              onClick={resetAll}
            >
              Reset All Filters
            </button>
          </aside>

          <section className="explore-results">
            {loading ? (
              <div className="subpage-state" role="status">
                <span className="pulse-dot" aria-hidden="true" />
                <span className="mono">Scanning index...</span>
              </div>
            ) : error ? (
              <div className="subpage-card bracket-frame">
                <div className="section-eyebrow">API Notice</div>
                <p className="subpage-subtitle">{error}</p>
              </div>
            ) : items.length === 0 ? (
              <div className="subpage-card bracket-frame">
                <div className="section-eyebrow">Zero Matches</div>
                <h2 className="profile-section-heading">No entries found</h2>
                <p className="subpage-subtitle" style={{ marginTop: '8px' }}>
                  Try broadening your search terms or clearing active filters.
                </p>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ marginTop: '16px' }}
                  onClick={resetAll}
                >
                  Clear Filters
                </button>
              </div>
            ) : (
              <>
                <div className="explore-grid">
                  {items.map((item) => {
                    const cover = safeUrl(item.coverImageUrl)
                    return (
                      <Link
                        key={item.id}
                        to={`/posts/${item.slug}`}
                        className="dispatch-card"
                      >
                        {cover && (
                          <div className="dispatch-thumb">
                            <img src={cover} alt="" loading="lazy" />
                          </div>
                        )}
                        <div className="dispatch-body">
                          <div className="tag-row">
                            <span className="badge badge-red">
                              {formatContentType(item.type)}
                            </span>
                            <span className="badge">{item.difficulty}</span>
                          </div>
                          <h2 className="dispatch-title">{item.title}</h2>
                          <p className="dispatch-summary">{item.summary}</p>
                          <div className="dispatch-footer">
                            <span>
                              {item.author.handle
                                ? `@${item.author.handle}`
                                : item.author.name}
                            </span>
                            <span className="read-link">
                              <span>{item.readTimeMinutes}m</span>
                              <ArrowRightIcon size={13} />
                            </span>
                          </div>
                        </div>
                      </Link>
                    )
                  })}
                </div>

                {result.pageInfo.hasMore && result.pageInfo.nextCursor && (
                  <div style={{ marginTop: '28px', textAlign: 'center' }}>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      disabled={loadingMore}
                      onClick={() => void handleLoadMore()}
                    >
                      {loadingMore ? 'Loading...' : 'Load More Entries'}
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}
