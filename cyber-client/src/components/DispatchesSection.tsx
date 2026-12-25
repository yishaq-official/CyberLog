import { CATEGORIES, type Dispatch, type DispatchCategory } from '../data/dispatches'
import { ArrowRightIcon } from './Icons'

interface DispatchesSectionProps {
  dispatches: Dispatch[]
  activeCategory: DispatchCategory
  onChangeCategory: (category: DispatchCategory) => void
  onSelectDispatch: (dispatch: Dispatch) => void
}

export function DispatchesSection({
  dispatches,
  activeCategory,
  onChangeCategory,
  onSelectDispatch,
}: DispatchesSectionProps) {
  const filtered =
    activeCategory === 'All'
      ? dispatches
      : dispatches.filter((item) => item.category === activeCategory)

  return (
    <section id="dispatches" className="section" aria-labelledby="dispatches-heading">
      <div className="container">
        <div className="section-header">
          <div>
            <div className="section-eyebrow">Research Archive</div>
            <h2 id="dispatches-heading" className="section-title">
              Latest Dispatches
            </h2>
          </div>
          <p className="section-subtitle">
            Filter field notes by discipline — from kernel exploitation and malware
            reversing to cloud IAM and DFIR.
          </p>
        </div>

        <div className="filter-bar" role="tablist" aria-label="Filter dispatches by category">
          {CATEGORIES.map((category) => {
            const isActive = category === activeCategory
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`filter-tab${isActive ? ' active' : ''}`}
                onClick={() => onChangeCategory(category)}
              >
                {category}
              </button>
            )
          })}
        </div>

        <div className="dispatches-grid">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              className="dispatch-card"
              onClick={() => onSelectDispatch(item)}
            >
              <div className="dispatch-thumb">
                <img src={item.image} alt="" loading="lazy" />
                <div className="dispatch-thumb-bar">
                  <span
                    className={`badge ${
                      item.severity === 'CRITICAL' ? 'badge-critical' : 'badge-red'
                    }`}
                  >
                    {item.category}
                  </span>
                  <span className="badge">{item.code}</span>
                </div>
              </div>

              <div className="dispatch-body">
                <div className="dispatch-meta">
                  <span>{item.date}</span>
                  <span className="text-red">·</span>
                  <span>{item.readTime}</span>
                </div>

                <h3 className="dispatch-title">{item.title}</h3>
                <p className="dispatch-summary">{item.summary}</p>

                <div className="dispatch-footer">
                  <span>by {item.author}</span>
                  <span className="read-link">
                    <span>Open</span>
                    <ArrowRightIcon size={13} />
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
