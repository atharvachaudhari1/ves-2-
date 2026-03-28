import { readActivity, type ActivityEvent } from './activity'

export type ThreatCategory = 'Digital Arrest' | 'Phishing' | 'OTP Fraud' | 'Other'

export type DashboardMetrics = {
  threatsDetected: number
  resolved: number
  blocked: number
  totalThreats: number
  mostDetected: ThreatCategory
  avgResponseSeconds: number | null
  blockedNow: number
  donut: Array<{ label: ThreatCategory; value: number; color: string }>
  seriesThreats: number[]
  seriesBlocks: number[]
  labels: string[]
  recent: Array<{
    id: string
    title: string
    time: string
    tone: 'good' | 'warn' | 'bad' | 'neutral'
    detail: string
  }>
  deviceVulnerabilityScore: number
  trustScore: number
}

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n))
}

function isThreat(ev: ActivityEvent) {
  if (ev.type !== 'analyze') return false
  const risk = (ev.meta as any)?.risk
  return risk === 'danger' || risk === 'warning'
}

function threatToneFromRisk(risk: unknown): 'good' | 'warn' | 'bad' | 'neutral' {
  if (risk === 'danger') return 'bad'
  if (risk === 'warning') return 'warn'
  if (risk === 'safe') return 'good'
  return 'neutral'
}

function categoryFromFlags(flags: unknown): ThreatCategory {
  const arr = Array.isArray(flags) ? flags.map(String) : []
  const set = new Set(arr)
  if (set.has('agency_name') && (set.has('legal_threat') || set.has('isolation'))) return 'Digital Arrest'
  if (set.has('payment')) return 'Phishing'
  if (set.has('id_abuse')) return 'OTP Fraud'
  return 'Other'
}

function fmtTime(at: number) {
  return new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export function computeDashboardMetrics(now = Date.now()): DashboardMetrics {
  const activity = readActivity()
  const dayAgo = now - 24 * 60 * 60 * 1000
  const recentActivity = activity.filter((a) => a.at >= dayAgo)

  const threats = recentActivity.filter(isThreat)
  const danger = threats.filter((t) => (t.meta as any)?.risk === 'danger')

  const resolved = recentActivity.filter((a) => a.type === 'resolved').length
  const blocked = recentActivity.filter((a) => a.type === 'block').length

  const byCat = new Map<ThreatCategory, number>([
    ['Digital Arrest', 0],
    ['Phishing', 0],
    ['OTP Fraud', 0],
    ['Other', 0],
  ])

  for (const t of threats) {
    const flags = (t.meta as any)?.flags
    const cat = categoryFromFlags(flags)
    byCat.set(cat, (byCat.get(cat) || 0) + 1)
  }

  const donutTotal = Array.from(byCat.values()).reduce((a, b) => a + b, 0) || 1
  const donut = (['Digital Arrest', 'Phishing', 'OTP Fraud', 'Other'] as ThreatCategory[]).map((label) => {
    const count = byCat.get(label) || 0
    const value = Math.round((count / donutTotal) * 100)
    const color =
      label === 'Digital Arrest'
        ? '#15803d'
        : label === 'Phishing'
          ? '#0ea5e9'
          : label === 'OTP Fraud'
            ? '#8b5cf6'
            : '#ffcc00'
    return { label, value, color }
  })

  const mostDetected =
    (Array.from(byCat.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] as ThreatCategory) || 'Other'

  // Simple “avg response”: time between first DANGER and next RESOLVED, averaged.
  const responseSamples: number[] = []
  const sorted = [...recentActivity].sort((a, b) => a.at - b.at)
  let lastDangerAt: number | null = null
  for (const ev of sorted) {
    if (ev.type === 'analyze' && (ev.meta as any)?.risk === 'danger') lastDangerAt = ev.at
    if (ev.type === 'resolved' && lastDangerAt != null) {
      responseSamples.push((ev.at - lastDangerAt) / 1000)
      lastDangerAt = null
    }
  }
  const avgResponseSeconds =
    responseSamples.length > 0 ? responseSamples.reduce((a, b) => a + b, 0) / responseSamples.length : null

  // Time series: last 10 hours buckets
  const buckets = 10
  const hourMs = 60 * 60 * 1000
  const start = now - (buckets - 1) * hourMs
  const seriesThreats = Array.from({ length: buckets }, () => 0)
  const seriesBlocks = Array.from({ length: buckets }, () => 0)
  const labels = Array.from({ length: buckets }, (_, i) =>
    new Date(start + i * hourMs).toLocaleTimeString([], { hour: '2-digit' }),
  )

  for (const ev of recentActivity) {
    const idx = Math.floor((ev.at - start) / hourMs)
    if (idx < 0 || idx >= buckets) continue
    if (isThreat(ev)) seriesThreats[idx] += 1
    if (ev.type === 'block' || ev.type === 'quarantine') seriesBlocks[idx] += 1
  }

  const recent = recentActivity
    .slice(0, 6)
    .map((a) => ({
      id: a.id,
      title: a.title,
      time: fmtTime(a.at),
      tone: a.type === 'analyze' ? threatToneFromRisk((a.meta as any)?.risk) : a.tone || 'neutral',
      detail: a.detail || '',
    }))

  // “Device vulnerability” and “trust” computed from current posture (events), not hardcoded.
  const protectionsOn = recentActivity.filter((a) => a.type === 'protection' && /Enabled/i.test(a.title)).length
  const protectionsOff = recentActivity.filter((a) => a.type === 'protection' && /Disabled/i.test(a.title)).length
  const updateRecencyHours = clamp((now - (readDefsLastUpdatedAt() || now)) / hourMs, 0, 72)

  const deviceVulnerabilityScore = clamp(Math.round(35 + danger.length * 8 + protectionsOff * 6 - protectionsOn * 2), 0, 100)
  const trustScore = clamp(Math.round(92 - danger.length * 6 - updateRecencyHours * 0.4 - protectionsOff * 4 + protectionsOn * 1), 0, 100)

  return {
    threatsDetected: threats.length,
    resolved,
    blocked,
    totalThreats: threats.length,
    mostDetected,
    avgResponseSeconds,
    blockedNow: 0,
    donut,
    seriesThreats,
    seriesBlocks,
    labels,
    recent,
    deviceVulnerabilityScore,
    trustScore,
  }
}

function readDefsLastUpdatedAt(): number | null {
  try {
    const raw = localStorage.getItem('sw3_definitions')
    if (!raw) return null
    const v = JSON.parse(raw)
    const t = Number(v?.lastUpdatedAt)
    return Number.isFinite(t) ? t : null
  } catch {
    return null
  }
}

