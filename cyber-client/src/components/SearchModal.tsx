import { useEffect, useMemo, useRef, useState } from 'react'
import type { Dispatch } from '../data/dispatches'
import { CloseIcon, SearchIcon } from './Icons'

interface SearchModalProps {
  open: boolean
  dispatches: Dispatch[]
  onClose: () => void
  onSelect: (dispatch: Dispatch) => void
}

export function SearchModal({ open, dispatches, onClose, onSelect }: SearchModalProps) {
  const [query, setQuery] = useState('')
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

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return dispatches
    return dispatches.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.tags.some((tag) => tag.toLowerCase().includes(q)),
    )
  }, [dispatches, query])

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
            placeholder="Search by keyword, CVE, tag, or category..."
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
          {results.length === 0 ? (
            <div className="search-empty">
              No dispatches matched &ldquo;{query.trim()}&rdquo;.
            </div>
          ) : (
            results.map((item) => (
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
      </div>
    </div>
  )
}
