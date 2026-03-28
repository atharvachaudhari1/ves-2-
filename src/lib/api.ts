import type { AnalyzeResult, CheckScamResult, Health, ImageReport, Risk } from '../types/sw3'

export function mapCheckScamToAnalyzeResult(c: CheckScamResult): AnalyzeResult {
  const score = c.scam_score
  const lower = String(c.label).toLowerCase()
  const isScam = lower.includes('scam')
  const isSuspicious = lower.includes('suspicious')
  let risk: Risk = 'safe'
  if (score >= 70 || (isScam && score >= 50)) risk = 'danger'
  else if (score >= 36 || isScam || isSuspicious) risk = 'warning'
  const conf = typeof c.confidence === 'number' ? c.confidence : score
  const src = c.source
  const detail =
    Array.isArray(c.reasons) && c.reasons.length > 0 ? c.reasons.join(' · ') : c.reason
  return {
    risk,
    riskScore: score,
    summary: detail,
    flags: [c.scam_type, src, `${Math.round(conf)}% confidence`].filter(Boolean),
    signals: [
      {
        icon: isScam ? '🚨' : isSuspicious ? '⚠️' : '✅',
        label: c.scam_type || c.label,
        detail,
      },
    ],
    showAlert: isScam && score >= 70,
  }
}

/** Rule + Hugging Face + fallback (`/api/check-scam`). */
export async function postCheckScamMessage(message: string): Promise<CheckScamResult> {
  const resp = await fetch('/api/check-scam', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message }),
  })
  const data = (await resp.json()) as CheckScamResult & { error?: string }
  if (!resp.ok) throw new Error(data.error || `Request failed (${resp.status})`)
  if (typeof data.label !== 'string' || typeof data.scam_score !== 'number') {
    throw new Error(data.error || 'Invalid check-scam response')
  }
  const withReasons: CheckScamResult = {
    ...(data as CheckScamResult),
    reasons: Array.isArray((data as CheckScamResult).reasons)
      ? (data as CheckScamResult).reasons!
      : typeof data.reason === 'string' && data.reason
        ? [data.reason]
        : [],
  }
  return withReasons
}

export async function postAnalyzeText(text: string): Promise<AnalyzeResult> {
  const resp = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  })
  const data = (await resp.json()) as AnalyzeResult | { error?: string }
  if (!resp.ok) throw new Error((data as any)?.error || `Request failed (${resp.status})`)
  return data as AnalyzeResult
}

export async function postAnalyzeImage(file: File): Promise<ImageReport> {
  const fd = new FormData()
  fd.set('file', file, file.name)
  const resp = await fetch('/api/analyze-image', { method: 'POST', body: fd })
  const data = (await resp.json()) as ImageReport | { error?: string }
  if (!resp.ok) throw new Error((data as any)?.error || `Request failed (${resp.status})`)
  return data as ImageReport
}

/** Dedupes parallel callers + caches briefly so multiple hooks / Strict Mode do not spam /api/health. */
const HEALTH_CACHE_MS = 60_000
type HealthCacheEntry = { data: Health; exp: number }
const healthCache = new Map<string, HealthCacheEntry>()
const healthInflight = new Map<string, Promise<Health>>()

function healthCacheKey(apiBase?: string) {
  return String(apiBase || '').replace(/\/+$/, '') || '__default__'
}

function healthUrlFor(apiBase?: string) {
  const base = String(apiBase || '').replace(/\/+$/, '')
  return base ? `${base}/health` : '/api/health'
}

export async function getHealth(opts?: { force?: boolean; apiBase?: string }): Promise<Health> {
  const key = healthCacheKey(opts?.apiBase)
  const url = healthUrlFor(opts?.apiBase)

  if (!opts?.force) {
    const hit = healthCache.get(key)
    if (hit && Date.now() < hit.exp) return hit.data
    const inflight = healthInflight.get(key)
    if (inflight) return inflight
  }

  const p = (async () => {
    const r = await fetch(url)
    const data = (await r.json()) as Health
    if (!r.ok) throw new Error('Health check failed')
    healthCache.set(key, { data, exp: Date.now() + HEALTH_CACHE_MS })
    return data
  })()

  if (!opts?.force) {
    healthInflight.set(key, p)
    void p.finally(() => healthInflight.delete(key))
  }

  return p
}

