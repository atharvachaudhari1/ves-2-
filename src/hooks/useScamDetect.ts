import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

type AnalyzeResult = {
  score: number
  label: 'scam' | 'safe'
  category: string
  flags: string[]
  latency_ms: number
  warning?: string
}

type BatchResult = {
  results: AnalyzeResult[]
  threat_level: 'high' | 'medium' | 'none'
  scam_count: number
  total: number
}

const OFFLINE_RULES = {
  authority: /\b(cbi|ed|nia|ncb|cyber\s*cell|police|inspector|court|government|trai|customs)\b/i,
  threat: /\b(arrest|warrant|jail|prison|fir|freeze|legal\s*action|criminal\s*case|money\s*laundering|hawala)\b/i,
  payment: /\b(pay|payment|transfer|upi|neft|rtgs|wire|send\s*money|fee|penalty|rupee|₹)\b/i,
  urgency: /\b(urgent|immediately|right\s*now|turant|jaldi|last\s*chance|within\s+\d+\s+(minute|hour))\b/i,
  secrecy: /\b(do\s*not\s*tell|don't\s*tell|dont\s*tell|kisi\s*ko\s*mat\s*batao|screen\s*share)\b/i,
  otp: /\b(otp|one.?time.?password|verification\s*code|share\s*code|kyc|account\s*blocked)\b/i,
  courier: /\b(parcel|package|courier|delivery|shipment|customs\s*hold|seized)\b/i,
}

function normalizeText(input: string) {
  return String(input || '').trim()
}

function offlineAnalyzeText(raw: string): AnalyzeResult {
  const text = normalizeText(raw)
  const t = text.toLowerCase()
  let score = 4
  const flags: string[] = []

  const add = (ok: boolean, points: number, flag?: string) => {
    if (!ok) return
    score += points
    if (flag && !flags.includes(flag)) flags.push(flag)
  }

  add(OFFLINE_RULES.authority.test(t), 18, 'authority_impersonation')
  add(OFFLINE_RULES.threat.test(t), 20, 'threat')
  add(OFFLINE_RULES.payment.test(t), 18, 'payment_demand')
  add(OFFLINE_RULES.urgency.test(t), 12, 'urgency')
  add(OFFLINE_RULES.secrecy.test(t), 14, 'secrecy')
  add(OFFLINE_RULES.otp.test(t), 15, 'otp')
  add(OFFLINE_RULES.courier.test(t), 10, 'courier')

  score = Math.max(0, Math.min(99, score))
  const label: 'scam' | 'safe' = score >= 50 ? 'scam' : 'safe'

  const category = OFFLINE_RULES.authority.test(t)
    ? 'digital_arrest'
    : OFFLINE_RULES.otp.test(t)
      ? 'otp_fraud'
      : OFFLINE_RULES.courier.test(t)
        ? 'courier_scam'
        : 'safe'

  return {
    score: Number((score / 100).toFixed(4)),
    label,
    category,
    flags,
    latency_ms: 0,
    warning:
      label === 'scam'
        ? 'Offline scan flagged this message as suspicious. Verify through official channels before paying or sharing OTP.'
        : 'Offline scan did not find strong scam signals.',
  }
}

function offlineAnalyzeBatch(texts: string[]): BatchResult {
  const results = texts.map((t) => offlineAnalyzeText(t))
  const total = results.length
  const scamCount = results.filter((r) => r.label === 'scam').length
  const ratio = total > 0 ? scamCount / total : 0
  const threatLevel: 'high' | 'medium' | 'none' = ratio >= 0.5 ? 'high' : ratio > 0 ? 'medium' : 'none'
  return {
    results,
    threat_level: threatLevel,
    scam_count: scamCount,
    total,
  }
}

function getApiBaseUrl() {
  const viteUrl = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_API_URL : ''
  const reactUrl =
    typeof globalThis !== 'undefined' && (globalThis as any).process?.env?.REACT_APP_API_URL
      ? String((globalThis as any).process.env.REACT_APP_API_URL)
      : ''
  return String(viteUrl || reactUrl || '').replace(/\/+$/, '')
}

function isHealthyPayload(data: any) {
  return Boolean(data && (data.status === 'ok' || data.ok === true))
}

function normalizeAnalyzeResponse(data: any): AnalyzeResult {
  if (data && typeof data === 'object' && typeof data.label === 'string' && typeof data.score === 'number') {
    return data as AnalyzeResult
  }

  // Adapt app-backend format (/api/analyze) to scam-detector format.
  const risk = String(data?.risk || 'safe')
  const riskScoreNum = Number(data?.riskScore ?? 0)
  const score = Number.isFinite(riskScoreNum) ? Math.max(0, Math.min(1, riskScoreNum / 100)) : 0
  const label: 'scam' | 'safe' = risk === 'danger' || score >= 0.5 ? 'scam' : 'safe'
  const category =
    risk === 'danger'
      ? 'digital_arrest'
      : Array.isArray(data?.flags) && data.flags.some((f: any) => String(f).toLowerCase().includes('otp'))
        ? 'otp_fraud'
        : 'safe'

  return {
    score: Number(score.toFixed(4)),
    label,
    category,
    flags: Array.isArray(data?.flags) ? data.flags.map(String) : [],
    latency_ms: 0,
    warning: String(data?.summary || ''),
  }
}

export function useScamDetect() {
  const apiBase = useMemo(() => getApiBaseUrl(), [])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<AnalyzeResult | BatchResult | null>(null)
  const [isApiOnline, setIsApiOnline] = useState(false)
  const debounceRef = useRef<number | null>(null)

  const checkHealth = useCallback(async () => {
    try {
      const healthUrl = apiBase ? `${apiBase}/health` : '/api/health'
      const r = await fetch(healthUrl)
      const data = (await r.json().catch(() => ({}))) as any
      setIsApiOnline(Boolean(r.ok && isHealthyPayload(data)))
      return Boolean(r.ok)
    } catch {
      setIsApiOnline(false)
      return false
    }
  }, [apiBase])

  useEffect(() => {
    checkHealth()
  }, [checkHealth])

  useEffect(
    () => () => {
      if (debounceRef.current != null) window.clearTimeout(debounceRef.current)
    },
    [],
  )

  const scanMessage = useCallback(
    async (text: string) => {
      const payload = String(text || '').trim()
      if (!payload) return null
      setLoading(true)
      setError(null)
      try {
        const analyzeUrl = apiBase ? `${apiBase}/analyze` : '/api/analyze'
        const resp = await fetch(analyzeUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: payload }),
        })
        const data = (await resp.json().catch(() => ({}))) as any
        if (!resp.ok) throw new Error(data?.detail || data?.error || `Analyze failed (${resp.status})`)
        const normalized = normalizeAnalyzeResponse(data)
        setResult(normalized)
        setIsApiOnline(true)
        return normalized
      } catch (err) {
        const fallback = offlineAnalyzeText(payload)
        setResult(fallback)
        setError('API offline. Used local offline scan rules.')
        setIsApiOnline(false)
        return fallback
      } finally {
        setLoading(false)
      }
    },
    [apiBase],
  )

  const scanMessageDebounced = useCallback(
    (text: string) =>
      new Promise<AnalyzeResult | null>((resolve) => {
        if (debounceRef.current != null) window.clearTimeout(debounceRef.current)
        debounceRef.current = window.setTimeout(async () => {
          const data = await scanMessage(text)
          resolve(data)
        }, 600)
      }),
    [scanMessage],
  )

  const scanBatch = useCallback(
    async (texts: string[]) => {
      const arr = Array.isArray(texts) ? texts.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 20) : []
      if (arr.length === 0) return null
      setLoading(true)
      setError(null)
      try {
        const batchUrl = apiBase ? `${apiBase}/analyze/batch` : '/api/analyze/batch'
        const resp = await fetch(batchUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ texts: arr }),
        })
        const data = (await resp.json().catch(() => ({}))) as any
        if (!resp.ok) {
          // If backend has no native batch endpoint, degrade gracefully using single-message scans.
          if (resp.status === 404 || resp.status === 405) {
            const analyzeUrl = apiBase ? `${apiBase}/analyze` : '/api/analyze'
            const singles = await Promise.all(
              arr.map(async (text) => {
                const r = await fetch(analyzeUrl, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ text }),
                })
                const d = (await r.json().catch(() => ({}))) as any
                if (!r.ok) throw new Error(d?.detail || d?.error || `Analyze failed (${r.status})`)
                return normalizeAnalyzeResponse(d)
              }),
            )
            const scamCount = singles.filter((x) => x.label === 'scam').length
            const threatLevel: BatchResult['threat_level'] =
              scamCount === 0 ? 'none' : scamCount >= Math.ceil(arr.length / 2) ? 'high' : 'medium'
            const merged: BatchResult = {
              results: singles,
              threat_level: threatLevel,
              scam_count: scamCount,
              total: arr.length,
            }
            setResult(merged)
            setIsApiOnline(true)
            return merged
          }
          throw new Error(data?.detail || data?.error || `Batch scan failed (${resp.status})`)
        }
        setResult(data as BatchResult)
        setIsApiOnline(true)
        return data as BatchResult
      } catch (err) {
        const fallback = offlineAnalyzeBatch(arr)
        setResult(fallback)
        setError('API offline. Used local offline batch scan rules.')
        setIsApiOnline(false)
        return fallback
      } finally {
        setLoading(false)
      }
    },
    [apiBase],
  )

  return {
    scanMessage,
    scanMessageDebounced,
    scanBatch,
    loading,
    error,
    result,
    isApiOnline,
    checkHealth,
  }
}

