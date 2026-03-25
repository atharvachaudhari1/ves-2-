import { useMemo, useState } from 'react'
import type { AlertItem } from '../../types/sw3'

function toneFromRisk(risk: AlertItem['risk']) {
  if (risk === 'danger') return 'bad'
  if (risk === 'warning') return 'warn'
  return 'good'
}

export function AlertOverlay({
  enabled,
  alerts,
  onDismiss,
  onClearAll,
}: {
  enabled: boolean
  alerts: AlertItem[]
  onDismiss: (id: string) => void
  onClearAll: () => void
}) {
  const [collapsed, setCollapsed] = useState(false)

  const top = alerts[0] || null
  const count = alerts.length

  const timeLabel = useMemo(() => {
    if (!top) return ''
    const d = new Date(top.createdAt)
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }, [top])

  if (!enabled) return null
  if (!top) return null

  const tone = toneFromRisk(top.risk)

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${top.summary} (risk ${top.risk.toUpperCase()} ${Math.round(top.riskScore)}%)`)
    } catch {
      // no-op
    }
  }

  return (
    <div className={`aa-overlay aa-overlay--${tone}`} role="status" aria-live="polite">
      <div className="aa-overlay-head">
        <div className="aa-overlay-left">
          <div className="aa-overlay-badge" aria-hidden>
            ⚠
          </div>
          <div className="aa-overlay-meta">
            <div className="aa-overlay-title">
              {top.risk.toUpperCase()} alert · {top.kind === 'image' ? 'Image' : 'Message'}
              {count > 1 ? <span className="aa-overlay-count">+{count - 1}</span> : null}
            </div>
            <div className="aa-overlay-sub">
              {timeLabel} · {Math.round(top.riskScore)}%
            </div>
          </div>
        </div>

        <div className="aa-overlay-actions">
          <button className="aa-overlay-icon" type="button" onClick={() => setCollapsed((v) => !v)} aria-label="Collapse overlay">
            {collapsed ? '▾' : '▴'}
          </button>
          <button className="aa-overlay-icon" type="button" onClick={() => onDismiss(top.id)} aria-label="Dismiss alert">
            ✕
          </button>
        </div>
      </div>

      {!collapsed ? (
        <>
          <div className="aa-overlay-body">{top.summary}</div>
          <div className="aa-overlay-footer">
            <a className="aa-overlay-btn aa-overlay-btn--primary" href="tel:1930">
              Call 1930
            </a>
            <button className="aa-overlay-btn" type="button" onClick={copy}>
              Copy
            </button>
            {count > 1 ? (
              <button className="aa-overlay-btn" type="button" onClick={onClearAll}>
                Clear all
              </button>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  )
}

