export type ActivityEvent = {
  id: string
  at: number
  type:
    | 'analyze'
    | 'scan'
    | 'quarantine'
    | 'restore'
    | 'update'
    | 'web_check'
    | 'protection'
    | 'resolved'
    | 'block'
    | 'privacy_audit'
  title: string
  detail?: string
  tone?: 'good' | 'warn' | 'bad' | 'neutral'
  meta?: Record<string, unknown>
}

const KEY = 'sw3_activity'

export function readActivity(): ActivityEvent[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? (arr as ActivityEvent[]) : []
  } catch {
    return []
  }
}

export function addActivity(ev: Omit<ActivityEvent, 'id' | 'at'> & { id?: string; at?: number }) {
  const event: ActivityEvent = {
    id: ev.id || `act_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    at: ev.at || Date.now(),
    type: ev.type,
    title: ev.title,
    detail: ev.detail,
    tone: ev.tone,
    meta: ev.meta,
  }
  const next = [event, ...readActivity()].slice(0, 60)
  localStorage.setItem(KEY, JSON.stringify(next))
}

