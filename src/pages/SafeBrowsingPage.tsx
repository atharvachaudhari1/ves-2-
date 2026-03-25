import { useMemo, useState } from 'react'
import { addActivity } from '../lib/activity'
import { checkUrl } from '../lib/securityHeuristics'

function tone(risk: 'safe' | 'warning' | 'danger') {
  if (risk === 'danger') return 'bad'
  if (risk === 'warning') return 'warn'
  return 'good'
}

export function SafeBrowsingPage() {
  const [url, setUrl] = useState('')
  const [submitted, setSubmitted] = useState<string | null>(null)

  const result = useMemo(() => {
    if (!submitted) return null
    return checkUrl(submitted)
  }, [submitted])

  function run() {
    const v = url.trim()
    if (!v) return
    setSubmitted(v)
    const r = checkUrl(v)
    addActivity({
      type: 'web_check',
      title: `URL check: ${r.risk.toUpperCase()} (${Math.round(r.score)}%)`,
      detail: r.normalizedUrl || v,
      tone: tone(r.risk),
    })
  }

  return (
    <section className="aa-page">
      <div className="aa-page-grid aa-page-grid--single">
        <div className="aa-card aa-card--side">
          <div className="aa-card-head">
            <div>
              <div className="aa-card-tag aa-card-tag--good">Safe Browsing</div>
              <div className="aa-side-title">Check suspicious links</div>
            </div>
          </div>

          <div className="aa-analyze-sub">Paste a link to get a fast heuristic risk check (demo).</div>

          <input
            className="aa-input"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="example.com/login?verify=otp"
            aria-label="URL"
          />

          <div className="aa-analyze-actions">
            <button className="aa-pill-btn" type="button" onClick={run} disabled={!url.trim()}>
              Check URL
            </button>
            <button className="aa-pill-btn aa-pill-btn--ghost" type="button" onClick={() => (setUrl(''), setSubmitted(null))}>
              Clear
            </button>
          </div>

          {result ? (
            <div className="aa-result">
              <div className={`aa-risk-pill aa-risk-pill--${tone(result.risk)}`}>
                {result.risk.toUpperCase()} · {Math.round(result.score)}%
              </div>
              <div className="aa-result-row">
                <div className="aa-result-label">Reasons</div>
                <div className="aa-chips">
                  {result.reasons.slice(0, 8).map((r) => (
                    <span key={r} className="aa-chip">
                      {r}
                    </span>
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

