import { TOPICS, type DispatchCategory, type TopicPillar } from '../data/dispatches'
import { ArrowRightIcon, CloudIcon, CpuIcon, CrosshairIcon, ShieldIcon } from './Icons'

interface TopicsSectionProps {
  onSelectCategory: (category: DispatchCategory) => void
}

function TopicGlyph({ icon }: { icon: TopicPillar['icon'] }) {
  switch (icon) {
    case 'crosshair':
      return <CrosshairIcon size={20} />
    case 'cpu':
      return <CpuIcon size={20} />
    case 'cloud':
      return <CloudIcon size={20} />
    case 'shield':
      return <ShieldIcon size={20} />
  }
}

export function TopicsSection({ onSelectCategory }: TopicsSectionProps) {
  const handlePick = (category: DispatchCategory) => {
    onSelectCategory(category)
    document.getElementById('dispatches')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <section id="topics" className="section" aria-labelledby="topics-heading">
      <div className="container">
        <div className="section-header">
          <div>
            <div className="section-eyebrow">Core Tracks</div>
            <h2 id="topics-heading" className="section-title">
              Research Pillars
            </h2>
          </div>
          <p className="section-subtitle">
            Structured domains maintained by active offensive engineers, malware
            analysts, and defenders.
          </p>
        </div>

        <div className="topics-grid">
          {TOPICS.map((topic) => (
            <button
              key={topic.index}
              type="button"
              className="topic-card"
              onClick={() => handlePick(topic.category)}
            >
              <div className="topic-top">
                <span className="topic-index">{topic.index} //</span>
                <div className="topic-icon">
                  <TopicGlyph icon={topic.icon} />
                </div>
              </div>

              <h3 className="topic-title">{topic.title}</h3>
              <p className="topic-desc">{topic.description}</p>

              <div className="topic-meta">
                <span>{topic.count} Dispatches</span>
                <ArrowRightIcon size={14} className="text-red" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
