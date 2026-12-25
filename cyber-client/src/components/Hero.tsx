import heroVisual from '../assets/hero-visual.jpg'
import type { Dispatch } from '../data/dispatches'
import { ArrowRightIcon } from './Icons'

interface HeroProps {
  recentDispatches: Dispatch[]
  onSelectDispatch: (dispatch: Dispatch) => void
}

const TELEMETRY = [
  { value: '140+', label: 'Research Dispatches' },
  { value: '38', label: 'CVE Root-Cause Notes' },
  { value: 'Weekly', label: 'Threat Intel Briefs' },
  { value: '0%', label: 'Ads or Paywalls' },
]

export function Hero({ recentDispatches, onSelectDispatch }: HeroProps) {
  const leadDispatch = recentDispatches[0]

  return (
    <section id="top" className="hero">
      <div className="hero-media" aria-hidden="true">
        <img
          src={heroVisual}
          alt=""
          className="hero-bg-image"
        />
        <div className="hero-scrim" />
        <div className="hero-scanline" />
      </div>

      <div className="container hero-inner">
        <div className="reveal">
          <div className="hero-status">
            <span className="pulse-dot" aria-hidden="true" />
            <span>Live Research Feed</span>
            <span className="hero-status-sep">//</span>
            <span>Issue 042</span>
          </div>

          <h1 className="hero-title">
            Decode The <span className="hero-title-accent">Breach.</span>
            <br />
            Master The Wire.
          </h1>

          <p className="hero-lead">
            Independent offensive security write-ups, zero-day root-cause analyses,
            reverse engineering notes, and hardened defense playbooks — written by
            practitioners, zero noise.
          </p>

          <div className="hero-cta-row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => leadDispatch && onSelectDispatch(leadDispatch)}
            >
              <span>Read Issue 042</span>
              <ArrowRightIcon size={15} />
            </button>
            <a href="#dispatches" className="btn btn-ghost">
              Browse Archive
            </a>
          </div>
        </div>

        <aside
          className="hero-intel-card bracket-frame reveal reveal-delay-2"
          aria-label="Latest intelligence dispatches"
        >
          <div className="hero-intel-header">
            <span>Signal Intercept</span>
            <span className="text-red">● Active</span>
          </div>

          <div className="hero-intel-list">
            {recentDispatches.slice(0, 3).map((item) => (
              <button
                key={item.id}
                type="button"
                className="hero-intel-item"
                onClick={() => onSelectDispatch(item)}
              >
                <div className="hero-intel-meta">
                  <span className="text-red">{item.code}</span>
                  <span>{item.severity}</span>
                </div>
                <div className="hero-intel-title">{item.title}</div>
              </button>
            ))}
          </div>
        </aside>
      </div>

      <div className="container">
        <div className="hero-telemetry reveal reveal-delay-3">
          {TELEMETRY.map((stat) => (
            <div key={stat.label} className="telemetry-stat">
              <span className="telemetry-value">{stat.value}</span>
              <span className="telemetry-label">{stat.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
