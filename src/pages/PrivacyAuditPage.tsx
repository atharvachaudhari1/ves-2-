import { useState } from 'react'
import { addActivity } from '../lib/activity'
import { runPrivacyAudit, type PrivacyReport } from '../lib/privacyAudit'

function downloadJson(obj: unknown) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `sw3-privacy-audit-${Date.now()}.json`
  a.click()
  URL.revokeObjectURL(url)
}

export function PrivacyAuditPage() {
  const [status, setStatus] = useState<'idle' | 'running' | 'done' | 'error'>('idle')
  const [report, setReport] = useState<PrivacyReport | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function run() {
    setStatus('running')
    setError(null)
    try {
      const r = await runPrivacyAudit()
      setReport(r)
      setStatus('done')
      const tone = r.score >= 70 ? 'good' : r.score >= 40 ? 'warn' : 'bad'
      addActivity({
        type: 'privacy_audit',
        title: `Privacy audit: score ${r.score}/100`,
        detail: r.origin,
        tone,
        meta: { score: r.score, findings: r.findings.length },
      })
    } catch (e) {
      setStatus('error')
      setError(e instanceof Error ? e.message : 'Audit failed')
    }
  }

  const pillTone =
    report == null ? 'neutral' : report.score >= 70 ? 'good' : report.score >= 40 ? 'warn' : 'bad'

  return (
    <section className="aa-page">
      <div className="aa-page-grid aa-page-grid--single">
        <div className="aa-card aa-card--side">
          <div className="aa-card-head">
            <div>
              <div className="aa-card-tag aa-card-tag--good">Privacy</div>
              <div className="aa-side-title">Privacy audit</div>
            </div>
            {report ? (
              <div className={`aa-risk-pill aa-risk-pill--${pillTone}`}>SCORE · {report.score}/100</div>
            ) : (
              <div className="aa-risk-pill aa-risk-pill--neutral">READY</div>
            )}
          </div>

          <div className="aa-analyze-sub">
            Checks run in your browser only (storage, secure context, permissions, fingerprinting hints). This is not a full-device
            audit.
          </div>

          <div className="aa-analyze-actions">
            <button className="aa-pill-btn" type="button" onClick={run} disabled={status === 'running'}>
              {status === 'running' ? 'Auditing…' : 'Run audit'}
            </button>
            <button
              className="aa-pill-btn aa-pill-btn--ghost"
              type="button"
              onClick={() => report && downloadJson(report)}
              disabled={!report || status === 'running'}
            >
              Export report
            </button>
          </div>

          {error ? <div className="aa-error">{error}</div> : null}

          {report ? (
            <div className="aa-result">
              <div className="aa-kv" style={{ marginTop: 6 }}>
                <div className="aa-kv-row">
                  <div className="aa-kv-key">Origin</div>
                  <div className="aa-kv-val">{report.origin}</div>
                </div>
                <div className="aa-kv-row">
                  <div className="aa-kv-key">Checked</div>
                  <div className="aa-kv-val">{new Date(report.checkedAt).toLocaleString()}</div>
                </div>
              </div>

              <div className="aa-result-row">
                <div className="aa-result-label">Findings</div>
                <div className="aa-result-list">
                  {report.findings.map((f) => (
                    <div key={f.id} className="aa-signal">
                      <span className="aa-signal-ico" aria-hidden>
                        {f.severity === 'bad' ? '⛔' : f.severity === 'warn' ? '⚠️' : '✓'}
                      </span>
                      <div className="aa-signal-body">
                        <div className="aa-signal-title">
                          {f.title}{' '}
                          <span className={`aa-privacy-tag aa-privacy-tag--${f.severity}`}>{f.severity}</span>
                        </div>
                        <div className="aa-signal-detail">{f.detail}</div>
                        {f.recommendation ? <div className="aa-signal-detail">{f.recommendation}</div> : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}
