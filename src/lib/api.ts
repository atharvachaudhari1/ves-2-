import type { AnalyzeResult, CheckScamResult, Health, ImageReport, Risk } from '../types/sw3'

/** Avoids `resp.json()` on empty bodies (throws "Unexpected end of JSON input"). */
async function readResponseJson<T>(resp: Response): Promise<T> {
  const text = await resp.text()
  const trimmed = text.trim()
  if (!trimmed) {
    throw new Error(
      'API returned an empty response. Run `npm run dev:server` in another terminal, check `VITE_API_PROXY_TARGET` in `.env`, and use `npm run dev` (or `preview` with the backend up).',
    )
  }
  try {
    return JSON.parse(trimmed) as T
  } catch {
    throw new Error(
      `API response was not JSON (HTTP ${resp.status}). Is the dev server proxying /api to the VerifEye backend?`,
    )
  }
}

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
  const data = await readResponseJson<CheckScamResult & { error?: string }>(resp)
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
  const data = await readResponseJson<AnalyzeResult | { error?: string }>(resp)
  if (!resp.ok) throw new Error((data as any)?.error || `Request failed (${resp.status})`)
  return data as AnalyzeResult
}

export async function postAnalyzeImage(file: File): Promise<ImageReport> {
  const fd = new FormData()
  fd.set('file', file, file.name)
  const resp = await fetch('/api/analyze-image', { method: 'POST', body: fd })
  const data = await readResponseJson<ImageReport | { error?: string }>(resp)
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
    const data = await readResponseJson<Health>(r)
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

