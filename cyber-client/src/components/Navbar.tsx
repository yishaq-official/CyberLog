import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BrandMark, CloseIcon, MenuIcon, SearchIcon } from './Icons'

interface NavbarProps {
  onOpenSearch: () => void
}

const NAV_ITEMS = [
  { label: 'Dispatches', href: '#dispatches' },
  { label: 'Terminal', href: '#terminal' },
  { label: 'Topics', href: '#topics' },
  { label: 'Threat Log', href: '#threat-log' },
]

export function Navbar({ onOpenSearch }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header className={`navbar${scrolled ? ' scrolled' : ''}`}>
      <div className="container navbar-inner">
        <a href="#top" className="brand" aria-label="CyberLog home">
          <BrandMark />
          <span>
            CYBER<span className="brand-slash">//</span>LOG
          </span>
        </a>

        <nav className="nav-links" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => (
            <a key={item.href} href={item.href} className="nav-link">
              {item.label}
            </a>
          ))}
        </nav>

        <div className="nav-actions">
          <button
            type="button"
            className="search-trigger"
            onClick={onOpenSearch}
            aria-label="Search dispatches"
          >
            <SearchIcon size={14} />
            <span>Search</span>
            <span className="kbd">⌘K</span>
          </button>

          <Link to="/login" className="btn btn-ghost btn-sm nav-login-btn">
            Login
          </Link>

          <a href="#subscribe" className="btn btn-primary btn-sm">
            Subscribe
          </a>

          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <CloseIcon size={18} /> : <MenuIcon size={20} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav className="mobile-drawer" aria-label="Mobile navigation">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="nav-link"
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
            </a>
          ))}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '10px' }}>
            <Link
              to="/login"
              className="btn btn-ghost btn-sm"
              onClick={() => setMenuOpen(false)}
            >
              Operator Login
            </Link>
            <a
              href="#subscribe"
              className="btn btn-primary btn-sm"
              onClick={() => setMenuOpen(false)}
            >
              Subscribe to Brief
            </a>
          </div>
        </nav>
      )}
    </header>
  )
}
