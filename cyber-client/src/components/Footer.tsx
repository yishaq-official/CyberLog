import { useState } from 'react'
import { BrandMark, CheckIcon, CopyIcon } from './Icons'

const PGP_FINGERPRINT = '7F4A 9C2E 88B1 D403 E21A 660C 91F0 4D8E'

export function Footer() {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(PGP_FINGERPRINT.replace(/\s+/g, ''))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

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
            <button type="button" className="pgp-btn" onClick={handleCopy}>
              {copied ? (
                <CheckIcon size={13} className="text-red" />
              ) : (
                <CopyIcon size={13} />
              )}
              <span>{copied ? 'PGP KEY COPIED' : `PGP: ${PGP_FINGERPRINT.slice(0, 19)}...`}</span>
            </button>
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
              <li>
                <a href="#terminal">Signal Shell</a>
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
