import { useEffect } from 'react'
import type { Dispatch } from '../data/dispatches'
import { CloseIcon } from './Icons'

interface ArticleModalProps {
  dispatch: Dispatch | null
  onClose: () => void
}

export function ArticleModal({ dispatch, onClose }: ArticleModalProps) {
  useEffect(() => {
    if (!dispatch) return

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [dispatch, onClose])

  if (!dispatch) return null

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="article-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal-panel bracket-frame">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span className="badge badge-critical">{dispatch.code}</span>
            <span className="badge">{dispatch.category}</span>
            <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--steel-muted)' }}>
              {dispatch.readTime}
            </span>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Close report"
          >
            <CloseIcon size={17} />
          </button>
        </div>

        <img src={dispatch.image} alt="" className="modal-cover" />

        <div className="modal-content">
          <div className="featured-meta">
            <span>{dispatch.date}</span>
            <span className="text-red">/</span>
            <span>By {dispatch.author}</span>
            <span className="text-red">/</span>
            <span>{dispatch.authorRole}</span>
          </div>

          <h2 id="article-modal-title" className="modal-title">
            {dispatch.title}
          </h2>

          {dispatch.body.map((paragraph, index) => (
            <p key={index} className="modal-prose">
              {paragraph}
            </p>
          ))}

          {dispatch.snippet && (
            <div>
              <div
                className="mono"
                style={{
                  fontSize: '0.7rem',
                  color: 'var(--red-bright)',
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  marginBottom: '6px',
                }}
              >
                // {dispatch.snippet.label}
              </div>
              <pre className="code-block">
                <code>{dispatch.snippet.code}</code>
              </pre>
            </div>
          )}

          <div className="modal-takeaways">
            <h4>Key Defensive Takeaways</h4>
            <ul>
              {dispatch.takeaways.map((point, index) => (
                <li key={index}>{point}</li>
              ))}
            </ul>
          </div>

          <div className="tag-row">
            {dispatch.tags.map((tag) => (
              <span key={tag} className="tag-chip">
                #{tag}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
