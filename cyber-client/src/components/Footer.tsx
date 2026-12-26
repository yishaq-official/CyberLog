import { BrandMark } from './Icons'

export function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <a href="#top" className="brand" aria-label="CyberLog home">
              <BrandMark />
              <span>
                CYBER<span className="brand-slash">//</span>LOG
              </span>
            </a>
            <p className="footer-tagline">
              Independent cybersecurity research journal covering offensive
              tradecraft, malware analysis, and resilient defense engineering.
            </p>
          </div>

          <div>
            <h3 className="footer-col-title">Publication</h3>
            <ul className="footer-links">
              <li>
                <a href="#dispatches">Latest Dispatches</a>
              </li>
              <li>
                <a href="#topics">Research Pillars</a>
              </li>
              <li>
                <a href="#threat-log">Threat Log</a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="footer-col-title">Resources</h3>
            <ul className="footer-links">
              <li>
                <a href="#subscribe">Weekly Brief</a>
              </li>
              <li>
                <a href="#dispatches">YARA Rules</a>
              </li>
              <li>
                <a href="#threat-log">Advisory Index</a>
              </li>
              <li>
                <a href="#top">Disclosure Policy</a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="footer-col-title">Network</h3>
            <ul className="footer-links">
              <li>
                <a href="https://github.com" target="_blank" rel="noreferrer">
                  GitHub
                </a>
              </li>
              <li>
                <a href="https://x.com" target="_blank" rel="noreferrer">
                  X / Research Feed
                </a>
              </li>
              <li>
                <a href="mailto:research@cyberlog.sec">research@cyberlog.sec</a>
              </li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© 2026 CYBERLOG // ALL SIGNALS RESERVED</span>
          <span>
            PALETTE: <span className="text-red">CRIMSON</span> · OBSIDIAN · STEEL
          </span>
        </div>
      </div>
    </footer>
  )
}
