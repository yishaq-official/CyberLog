import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { THREAT_LOG, type ThreatAdvisory } from '../data/dispatches'
import { api } from '../lib/api'

interface LiveAdvisory {
  id: string
  cve: string
  component: string
  vector: string
  cvss: number
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW'
  status: 'PATCHED' | 'ACTIVE EXPLOIT' | 'MITIGATED'
  linkedPostSlugs: string[]
  publishedAt: string
}

interface DisplayRow {
  cve: string
  component: string
  vector: string
  cvss: number
  severity: string
  status: string
  published: string
  postSlug: string | null
}

function fromFallback(entry: ThreatAdvisory): DisplayRow {
  return {
    cve: entry.cve,
    component: entry.component,
    vector: entry.vector,
    cvss: entry.cvss,
    severity: entry.severity,
    status: entry.status,
    published: entry.published,
    postSlug: null,
  }
}

export function ThreatLog() {
  const [rows, setRows] = useState<DisplayRow[]>(() => THREAT_LOG.map(fromFallback))
  const [isLive, setIsLive] = useState(false)

  useEffect(() => {
    let active = true
    api
      .get<{ advisories: LiveAdvisory[] }>('/api/v1/advisories?limit=8')
      .then((res) => {
        if (!active || res.data.advisories.length === 0) return
        setRows(
          res.data.advisories.map((a) => ({
            cve: a.cve,
            component: a.component,
            vector: a.vector,
            cvss: a.cvss,
            severity: a.severity,
            status: a.status,
            published: new Date(a.publishedAt)
              .toLocaleDateString('en-US', { month: 'short', day: '2-digit' })
              .toUpperCase(),
            postSlug: a.linkedPostSlugs[0] ?? null,
          })),
        )
        setIsLive(true)
      })
      .catch(() => {
        // Keep curated fallback advisories cleanly
      })

    return () => {
      active = false
    }
  }, [])

  return (
    <section id="threat-log" className="section" aria-labelledby="threat-log-heading">
      <div className="container">
        <div className="section-header">
          <div>
            <div className="section-eyebrow">
              {isLive ? 'Live Bulletin · Synced' : 'Live Bulletin'}
            </div>
            <h2 id="threat-log-heading" className="section-title">
              Recent Threat Log
            </h2>
          </div>
          <p className="section-subtitle">
            Verified advisories tracked by the CyberLog research desk with CVSS
            scores and remediation status.
          </p>
        </div>

        <div className="threat-panel bracket-frame">
          <div className="threat-table-wrap">
            <table className="threat-table">
              <thead>
                <tr>
                  <th scope="col">Advisory ID</th>
                  <th scope="col">Component</th>
                  <th scope="col">Vector</th>
                  <th scope="col">CVSS</th>
                  <th scope="col">Status</th>
                  <th scope="col">Logged</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((entry) => {
                  const fillClass =
                    entry.severity === 'CRITICAL'
                      ? 'cvss-fill'
                      : entry.severity === 'HIGH'
                        ? 'cvss-fill high'
                        : 'cvss-fill medium'

                  return (
                    <tr key={entry.cve}>
                      <td>
                        {entry.postSlug ? (
                          <Link
                            to={`/posts/${encodeURIComponent(entry.postSlug)}`}
                            className="cve-id text-link"
                          >
                            {entry.cve}
                          </Link>
                        ) : (
                          <span className="cve-id">{entry.cve}</span>
                        )}
                      </td>
                      <td style={{ color: 'var(--steel-white)', fontWeight: 500 }}>
                        {entry.component}
                      </td>
                      <td>{entry.vector}</td>
                      <td>
                        <div className="cvss-wrap">
                          <span style={{ color: 'var(--steel-white)' }}>
                            {entry.cvss.toFixed(1)}
                          </span>
                          <div className="cvss-bar" aria-hidden="true">
                            <div
                              className={fillClass}
                              style={{ width: `${(entry.cvss / 10) * 100}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            entry.status === 'ACTIVE EXPLOIT'
                              ? 'badge-critical'
                              : entry.status === 'MITIGATED'
                                ? 'badge-red'
                                : 'badge-silver'
                          }`}
                        >
                          {entry.status}
                        </span>
                      </td>
                      <td className="mono" style={{ fontSize: '0.76rem' }}>
                        {entry.published}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  )
}
