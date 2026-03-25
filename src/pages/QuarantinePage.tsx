import { useMemo, useState } from 'react'
import { addActivity } from '../lib/activity'

type QItem = {
  id: string
  name: string
  sha256?: string
  reason: string
  at: number
}

const KEY = 'sw3_quarantine'

function readQ(): QItem[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? (arr as QItem[]) : []
  } catch {
    return []
  }
}

function writeQ(items: QItem[]) {
  localStorage.setItem(KEY, JSON.stringify(items))
}

export function QuarantinePage() {
  const [items, setItems] = useState<QItem[]>(() => readQ())

  const sorted = useMemo(() => [...items].sort((a, b) => b.at - a.at), [items])

  function remove(id: string) {
    const it = items.find((x) => x.id === id)
    const next = items.filter((x) => x.id !== id)
    setItems(next)
    writeQ(next)
    addActivity({ type: 'quarantine', title: 'Deleted from quarantine', detail: it?.name, tone: 'neutral' })
  }

  function restore(id: string) {
    const it = items.find((x) => x.id === id)
    const next = items.filter((x) => x.id !== id)
    setItems(next)
    writeQ(next)
    addActivity({ type: 'restore', title: 'Restored (demo)', detail: it?.name, tone: 'warn' })
  }

  return (
    <section className="aa-page">
      <div className="aa-page-grid aa-page-grid--single">
        <div className="aa-card aa-card--side">
          <div className="aa-card-head">
            <div>
              <div className="aa-card-tag">Quarantine</div>
              <div className="aa-side-title">Isolated items</div>
            </div>
            <button
              className="aa-ghost-btn"
              type="button"
              onClick={() => {
                setItems([])
                writeQ([])
                addActivity({ type: 'quarantine', title: 'Quarantine cleared', tone: 'neutral' })
              }}
              disabled={sorted.length === 0}
            >
              Clear
            </button>
          </div>

          {sorted.length === 0 ? (
            <div className="aa-empty">No quarantined items.</div>
          ) : (
            <div className="aa-list">
              {sorted.map((q) => (
                <div key={q.id} className="aa-list-row">
                  <span className="aa-badge aa-badge--bad" aria-hidden />
                  <div className="aa-list-body">
                    <div className="aa-list-title">{q.name}</div>
                    <div className="aa-list-detail">
                      {q.reason}
                      {q.sha256 ? ` · sha256:${q.sha256.slice(0, 12)}…` : ''}
                    </div>
                  </div>
                  <div className="aa-list-time">
                    {new Date(q.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                  <div className="aa-row-actions">
                    <button className="aa-ghost-btn" type="button" onClick={() => restore(q.id)}>
                      Restore
                    </button>
                    <button className="aa-ghost-btn" type="button" onClick={() => remove(q.id)}>
                      Delete
                    </button>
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

