import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { BrandMark, CloseIcon, LogOutIcon, MenuIcon, SearchIcon } from './Icons'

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
  const { user, signOut } = useAuth()
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const displayInitial = (user?.name || user?.email || 'U').slice(0, 1).toUpperCase()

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
          <Link to="/explore" className="nav-link">
            Explore
          </Link>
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

          {user ? (
            <div className="nav-user-group">
              <Link to="/write" className="btn btn-primary btn-sm">
                Write
              </Link>
              <Link
                to="/dashboard"
                className="nav-user-chip"
                title={
                  user.emailVerified
                    ? `${user.email} (Verified) — Open Dashboard`
                    : `${user.email} (Verify email to publish) — Open Dashboard`
                }
              >
                <span className="nav-user-avatar" aria-hidden="true">
                  {displayInitial}
                </span>
                <span className="nav-user-name">{user.name || user.email}</span>
                {!user.emailVerified && (
                  <span className="nav-unverified-dot" aria-label="Email not verified" />
                )}
              </Link>

              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => void signOut()}
                aria-label="Sign out"
              >
                <LogOutIcon size={14} />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm nav-login-btn">
                Login
              </Link>

              <a href="#subscribe" className="btn btn-primary btn-sm">
                Subscribe
              </a>
            </>
          )}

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
          <Link
            to="/explore"
            className="nav-link"
            onClick={() => setMenuOpen(false)}
          >
            Explore
          </Link>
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
            {user ? (
              <>
                <Link
                  to="/write"
                  className="btn btn-primary btn-sm"
                  onClick={() => setMenuOpen(false)}
                >
                  Write New
                </Link>
                <Link
                  to="/dashboard"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setMenuOpen(false)}
                >
                  Dashboard
                </Link>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setMenuOpen(false)
                    void signOut()
                  }}
                >
                  <LogOutIcon size={14} />
                  <span>Sign Out ({user.name || user.email})</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setMenuOpen(false)}
                >
                  Operator Login
                </Link>
                <Link
                  to="/register"
                  className="btn btn-primary btn-sm"
                  onClick={() => setMenuOpen(false)}
                >
                  Create Account
                </Link>
              </>
            )}
          </div>
        </nav>
      )}
    </header>
  )
}
