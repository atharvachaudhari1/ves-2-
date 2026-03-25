import { useMemo, useState } from 'react'
import { addActivity, readActivity } from '../lib/activity'

type Defs = {
  version: string
  lastUpdatedAt: number
}

const KEY = 'sw3_definitions'

function readDefs(): Defs {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { version: '1.0.0-demo', lastUpdatedAt: Date.now() - 1000 * 60 * 60 * 6 }
    const v = JSON.parse(raw) as Partial<Defs>
    return {
      version: String(v.version || '1.0.0-demo'),
      lastUpdatedAt: Number(v.lastUpdatedAt || Date.now() - 1000 * 60 * 60 * 6),
    }
  } catch {
    return { version: '1.0.0-demo', lastUpdatedAt: Date.now() - 1000 * 60 * 60 * 6 }
  }
}

export function UpdatesPage() {
  const [defs, setDefs] = useState<Defs>(() => readDefs())
  const [checking, setChecking] = useState(false)

  const activity = useMemo(() => readActivity().slice(0, 12), [defs.lastUpdatedAt])

  async function check() {
    if (checking) return
    setChecking(true)
    addActivity({ type: 'update', title: 'Checking for updates…', tone: 'neutral' })

    await new Promise((r) => setTimeout(r, 700))
    const next = { version: '1.0.1-demo', lastUpdatedAt: Date.now() }
    localStorage.setItem(KEY, JSON.stringify(next))
    setDefs(next)
    setChecking(false)
    addActivity({ type: 'update', title: 'Definitions updated', detail: next.version, tone: 'good' })
  }

  return (
    <section className="aa-page">
      <div className="aa-page-grid">
        <div className="aa-card aa-card--side">
          <div className="aa-card-head">
            <div>
              <div className="aa-card-tag aa-card-tag--good">Updates</div>
              <div className="aa-side-title">Virus definitions</div>
            </div>
            <button className="aa-ghost-btn" type="button" onClick={check} disabled={checking}>
              {checking ? 'Checking…' : 'Check updates'}
            </button>
          </div>

          <div className="aa-kv">
            <div className="aa-kv-row">
              <div className="aa-kv-key">Version</div>
              <div className="aa-kv-val">{defs.version}</div>
            </div>
            <div className="aa-kv-row">
              <div className="aa-kv-key">Last update</div>
              <div className="aa-kv-val">{new Date(defs.lastUpdatedAt).toLocaleString()}</div>
            </div>
          </div>

          <div className="aa-note" style={{ marginTop: 12 }}>
            Demo note: a real antivirus would fetch signed definitions and verify integrity.
          </div>
        </div>

        <div className="aa-card aa-card--side">
          <div className="aa-card-head">
            <div>
              <div className="aa-card-tag">Activity</div>
              <div className="aa-side-title">Recent actions</div>
            </div>
          </div>

          {activity.length === 0 ? (
            <div className="aa-empty">No activity yet.</div>
          ) : (
            <div className="aa-list">
              {activity.map((a) => (
                <div key={a.id} className="aa-list-row">
                  <span className={`aa-badge aa-badge--${a.tone || 'neutral'}`} aria-hidden />
                  <div className="aa-list-body">
                    <div className="aa-list-title">{a.title}</div>
                    {a.detail ? <div className="aa-list-detail">{a.detail}</div> : null}
                  </div>
                  <div className="aa-list-time">
                    {new Date(a.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

