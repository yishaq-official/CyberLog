import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { DISPATCHES, type Dispatch, type DispatchCategory } from '../data/dispatches'
import { Navbar } from '../components/Navbar'
import { Hero } from '../components/Hero'
import { FeaturedPost } from '../components/FeaturedPost'
import { DispatchesSection } from '../components/DispatchesSection'
import { SignalTerminal } from '../components/SignalTerminal'
import { TopicsSection } from '../components/TopicsSection'
import { ThreatLog } from '../components/ThreatLog'
import { SubscribeSection } from '../components/SubscribeSection'
import { Footer } from '../components/Footer'
import { ArticleModal } from '../components/ArticleModal'
import { SearchModal } from '../components/SearchModal'

export function HomePage() {
  const [activeCategory, setActiveCategory] = useState<DispatchCategory>('All')
  const [selectedDispatch, setSelectedDispatch] = useState<Dispatch | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const { hash } = useLocation()

  const featuredDispatch = DISPATCHES.find((d) => d.featured) ?? DISPATCHES[0]

  useEffect(() => {
    if (!hash) return
    const target = document.getElementById(hash.slice(1))
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' })
    }
  }, [hash])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  return (
    <div className="app-shell">
      <div className="app-grid-bg" aria-hidden="true" />

      <Navbar onOpenSearch={() => setSearchOpen(true)} />

      <main>
        <Hero
          recentDispatches={DISPATCHES}
          onSelectDispatch={setSelectedDispatch}
        />

        <FeaturedPost
          dispatch={featuredDispatch}
          onSelect={setSelectedDispatch}
        />

        <DispatchesSection
          dispatches={DISPATCHES}
          activeCategory={activeCategory}
          onChangeCategory={setActiveCategory}
          onSelectDispatch={setSelectedDispatch}
        />

        <SignalTerminal />

        <TopicsSection onSelectCategory={setActiveCategory} />

        <ThreatLog />

        <SubscribeSection />
      </main>

      <Footer />

      <ArticleModal
        dispatch={selectedDispatch}
        onClose={() => setSelectedDispatch(null)}
      />

      <SearchModal
        open={searchOpen}
        dispatches={DISPATCHES}
        onClose={() => setSearchOpen(false)}
        onSelect={setSelectedDispatch}
      />
    </div>
  )
}
