import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { Dispatch } from '../data/dispatches'
import { api } from '../lib/api'
import { formatContentType, type ContentType } from '../types/content'
import { ArrowRightIcon, CloseIcon, SearchIcon } from './Icons'

interface SearchModalProps {
  open: boolean
  dispatches: Dispatch[]
  onClose: () => void
  onSelect: (dispatch: Dispatch) => void
}

interface LiveSearchItem {
  id: string
  slug: string
  type: ContentType
  title: string
  topic: string
  publishedAt: string | null
}

export function SearchModal({ open, dispatches, onClose, onSelect }: SearchModalProps) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [liveState, setLiveState] = useState<{
    query: string
    items: LiveSearchItem[]
    offline: boolean
  }>({ query: '', items: [], offline: false })
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)
    window.setTimeout(() => inputRef.current?.focus(), 20)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onClose])

  useEffect(() => {
    if (!open) return
    const trimmed = query.trim()
    if (trimmed.length < 2) return

    let active = true
    const timer = window.setTimeout(() => {
      api
        .get<{ items: LiveSearchItem[] }>(
          `/api/v1/content?q=${encodeURIComponent(trimmed)}&limit=6&sort=relevant`,
        )
        .then((res) => {
          if (active) {
            setLiveState({ query: trimmed, items: res.data.items, offline: false })
          }
        })
        .catch(() => {
          if (active) {
            setLiveState({ query: trimmed, items: [], offline: true })
          }
        })
    }, 220)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [open, query])

  const trimmed = query.trim()
  const useLive =
    trimmed.length >= 2 &&
    liveState.query === trimmed &&
    !liveState.offline

  const fallbackResults = useMemo(() => {
    const q = trimmed.toLowerCase()
    if (!q) return dispatches
    return dispatches.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.tags.some((tag) => tag.toLowerCase().includes(q)),
    )
  }, [dispatches, trimmed])

  if (!open) return null

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Search CyberLog dispatches"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal-panel search-panel bracket-frame">
        <div className="search-input-wrap">
          <SearchIcon size={17} className="text-red" />
          <input
            ref={inputRef}
            type="text"
            className="search-input"
            placeholder="Search blogs, tools, courses, CVE, or tags..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search query"
          />
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Close search"
          >
            <CloseIcon size={15} />
          </button>
        </div>

        <div className="search-results">
          {useLive ? (
            liveState.items.length === 0 ? (
              <div className="search-empty">
                No published entries matched &ldquo;{trimmed}&rdquo;.
              </div>
            ) : (
              liveState.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="search-result-item"
                  onClick={() => {
                    onClose()
                    setQuery('')
                    navigate(`/posts/${item.slug}`)
                  }}
                >
                  <div className="hero-intel-meta">
                    <span className="text-red">
                      {formatContentType(item.type)} · {item.topic}
                    </span>
                    {item.publishedAt && (
                      <span>
                        {new Date(item.publishedAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    )}
                  </div>
                  <div style={{ color: 'var(--steel-white)', fontWeight: 600, fontSize: '0.92rem' }}>
                    {item.title}
                  </div>
                </button>
              ))
            )
          ) : fallbackResults.length === 0 ? (
            <div className="search-empty">
              No dispatches matched &ldquo;{trimmed}&rdquo;.
            </div>
          ) : (
            fallbackResults.map((item) => (
              <button
                key={item.id}
                type="button"
                className="search-result-item"
                onClick={() => {
                  onClose()
                  setQuery('')
                  onSelect(item)
                }}
              >
                <div className="hero-intel-meta">
                  <span className="text-red">
                    {item.code} · {item.category}
                  </span>
                  <span>{item.date}</span>
                </div>
                <div style={{ color: 'var(--steel-white)', fontWeight: 600, fontSize: '0.92rem' }}>
                  {item.title}
                </div>
              </button>
            ))
          )}
        </div>

        <div className="search-footer-bar">
          <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--steel-dim)' }}>
            {useLive ? 'LIVE INDEX' : trimmed.length >= 2 && liveState.offline ? 'OFFLINE SHOWCASE' : 'QUICK JUMP'}
          </span>
          <Link
            to={trimmed ? `/explore?q=${encodeURIComponent(trimmed)}` : '/explore'}
            className="text-link"
            onClick={() => onClose()}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <span>Open Advanced Filters</span>
            <ArrowRightIcon size={13} />
          </Link>
        </div>
      </div>
    </div>
  )
}
