import type { Dispatch } from '../data/dispatches'
import { ArrowRightIcon } from './Icons'

interface FeaturedPostProps {
  dispatch: Dispatch
  onSelect: (dispatch: Dispatch) => void
}

export function FeaturedPost({ dispatch, onSelect }: FeaturedPostProps) {
  return (
    <section className="section" aria-labelledby="featured-heading">
      <div className="container">
        <div className="section-header">
          <div>
            <div className="section-eyebrow">Featured Report</div>
            <h2 id="featured-heading" className="section-title">
              Spotlight Investigation
            </h2>
          </div>
          <p className="section-subtitle">
            Deep technical teardowns prioritizing reproducible defense insights and
            upstream fixes.
          </p>
        </div>

        <article className="featured-card bracket-frame">
          <div className="featured-media">
            <img src={dispatch.image} alt={dispatch.title} />
            <div className="featured-media-overlay">
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                <span className="badge badge-critical">{dispatch.severity}</span>
                <span className="badge">{dispatch.code}</span>
              </div>
              <span className="badge badge-silver" style={{ alignSelf: 'flex-start' }}>
                {dispatch.category}
              </span>
            </div>
          </div>

          <div className="featured-body">
            <div className="featured-meta">
              <span>{dispatch.date}</span>
              <span className="text-red">/</span>
              <span>{dispatch.readTime}</span>
            </div>

            <h3 className="featured-title">{dispatch.title}</h3>
            <p className="featured-excerpt">{dispatch.summary}</p>

            <div className="tag-row">
              {dispatch.tags.map((tag) => (
                <span key={tag} className="tag-chip">
                  #{tag}
                </span>
              ))}
            </div>

            <div className="featured-footer">
              <div className="author-inline">
                <div className="author-avatar" aria-hidden="true">
                  {dispatch.authorInitials}
                </div>
                <div>
                  <div className="author-name">{dispatch.author}</div>
                  <div className="author-role">{dispatch.authorRole}</div>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onSelect(dispatch)}
              >
                <span>Read Report</span>
                <ArrowRightIcon size={14} />
              </button>
            </div>
          </div>
        </article>
      </div>
    </section>
  )
}
