function formatCategory(category?: string) {
  if (!category) return 'Unknown'
  return String(category)
    .split('_')
    .map((x) => x.charAt(0).toUpperCase() + x.slice(1))
    .join(' ')
}

type ThreatResult = {
  score?: number
  label?: string
  category?: string
  flags?: string[]
  warning?: string
}

export function ThreatAlert({ result, onDismiss }: { result: ThreatResult | null; onDismiss?: () => void }) {
  if (!result || result.label === 'safe') return null

  const scorePct = Math.round((Number(result.score) || 0) * 100)
  const flags = Array.isArray(result.flags) ? result.flags : []

  return (
    <div className="aa-threat-alert" role="alert" aria-live="assertive">
      <div className="aa-threat-alert-row">
        <strong className="aa-threat-alert-title">Scam detected</strong>
        <button type="button" className="aa-threat-dismiss" onClick={onDismiss}>
          Dismiss
        </button>
      </div>

      <div className="aa-threat-text">{result.warning || 'This message looks suspicious. Please verify before proceeding.'}</div>

      <div className="aa-threat-meta">
        <span className="aa-threat-score">{scorePct}% match</span>
        <span className="aa-threat-badge">{formatCategory(result.category)}</span>
      </div>

      {flags.length ? (
        <div className="aa-threat-flags">
          {flags.map((flag) => (
            <span key={flag} className="aa-threat-flag">
              {flag}
            </span>
          ))}
        </div>
      ) : null}

      <a className="aa-threat-call" href="tel:1930">
        Call 1930
      </a>
    </div>
  )
}

