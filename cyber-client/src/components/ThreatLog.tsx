import { THREAT_LOG } from '../data/dispatches'

export function ThreatLog() {
  return (
    <section id="threat-log" className="section" aria-labelledby="threat-log-heading">
      <div className="container">
        <div className="section-header">
          <div>
            <div className="section-eyebrow">Live Bulletin</div>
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
                {THREAT_LOG.map((entry) => {
                  const fillClass =
                    entry.severity === 'CRITICAL'
                      ? 'cvss-fill'
                      : entry.severity === 'HIGH'
                        ? 'cvss-fill high'
                        : 'cvss-fill medium'

                  return (
                    <tr key={entry.cve}>
                      <td>
                        <span className="cve-id">{entry.cve}</span>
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
