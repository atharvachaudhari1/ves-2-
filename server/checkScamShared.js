import { createHash } from 'node:crypto'

/** Fast rule engine (no API). Weights aligned with product spec. */
export function ruleEngine(text) {
  let score = 0
  const lower = String(text || '').toLowerCase()
  if (lower.includes('otp')) score += 30
  if (lower.includes('urgent')) score += 20
  if (lower.includes('arrest')) score += 40
  if (lower.includes('bank')) score += 20
  if (lower.includes('pay')) score += 20
  return clamp(score, 0, 100)
}

/** @deprecated use ruleEngine — kept for callers that import basicCheck */
export function basicCheck(text) {
  return ruleEngine(text)
}

export function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n))
}

export function parseModelJson(raw) {
  const cleaned = String(raw || '')
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim()
  const firstBrace = cleaned.indexOf('{')
  const lastBrace = cleaned.lastIndexOf('}')
  const candidate =
    firstBrace >= 0 && lastBrace > firstBrace ? cleaned.slice(firstBrace, lastBrace + 1) : cleaned
  return JSON.parse(candidate)
}

/** Above this rule score, skip Gemini (strong rule-only path). */
export const RULE_SKIP_GEMINI_THRESHOLD = 70

const CACHE_TTL_MS = Number(process.env.GEMINI_CACHE_TTL_MS ?? 120000)
const CACHE_MAX = Number(process.env.GEMINI_CACHE_MAX ?? 400)
const checkScamCache = new Map()

function checkScamCachePrune() {
  while (checkScamCache.size >= CACHE_MAX) {
    const k = checkScamCache.keys().next().value
    checkScamCache.delete(k)
  }
}

function checkScamCacheKey(message) {
  return createHash('sha256').update(String(message), 'utf8').digest('hex')
}

function buildGeminiPrompt(message) {
  return `Classify the following message:

Return ONLY JSON (no markdown):
{
  "label": "Scam or Safe",
  "scam_score": number (0-100),
  "scam_type": "OTP / job / digital arrest / phishing / none",
  "reason": "short explanation"
}

Message:
${JSON.stringify(message)}`
}

function pickScamScore(parsed) {
  const v = parsed.scam_score ?? parsed.scamScore
  return clamp(Number(v) || 0, 0, 100)
}

/**
 * REST only — same endpoint as /api/analyze (one round-trip per call; no SDK fan-out).
 */
async function geminiGenerateViaRest(apiKey, modelId, prompt, jsonMime) {
  const url =
    'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(modelId) +
    ':generateContent?key=' +
    encodeURIComponent(apiKey)

  const generationConfig = {
    temperature: 0.2,
    maxOutputTokens: 512,
    ...(jsonMime ? { responseMimeType: 'application/json' } : {}),
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig,
    }),
  })
  const data = await res.json()
  if (!res.ok || data.error) {
    throw new Error(data?.error?.message || `Gemini REST ${res.status}`)
  }
  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || ''
  if (!raw) {
    const fr = data?.candidates?.[0]?.finishReason
    throw new Error(fr ? `No text (finish: ${fr})` : 'Empty Gemini response')
  }
  return raw
}

function bodyFromParsed(parsed, h) {
  const apiScore = pickScamScore(parsed)
  const merged = Math.max(apiScore, h)
  const label = merged >= 50 ? 'Scam' : 'Safe'
  return {
    label,
    scam_score: merged,
    confidence: merged,
    reason:
      String(parsed.reason || '').trim() || (label === 'Scam' ? 'Risk signals detected.' : 'No strong scam indicators.'),
    scam_type: String(parsed.scam_type || parsed.scamType || '').trim() || '—',
    source: 'gemini',
    tier: 'gemini',
  }
}

/** Offline scoring when Gemini is unavailable or misconfigured. */
export function fallbackAI(text) {
  const lower = String(text || '').toLowerCase()
  let score = 50
  const reasons = []

  if (lower.includes('otp')) {
    score += 20
    reasons.push('Requests OTP')
  }
  if (lower.includes('urgent') || lower.includes('immediately')) {
    score += 15
    reasons.push('Creates urgency')
  }
  if (lower.includes('arrest') || lower.includes('police')) {
    score += 25
    reasons.push('Authority threat')
  }

  score = clamp(score, 0, 100)
  const label = score > 70 ? 'Scam' : 'Suspicious'
  return {
    label,
    scam_score: score,
    confidence: score,
    scam_type: 'Fallback AI',
    reason: reasons.length ? reasons.join(', ') : 'Offline scoring (no strong keyword hits)',
    source: 'fallback',
    tier: 'light',
  }
}

function fallbackWithNote(text, note) {
  const base = fallbackAI(text)
  return {
    ...base,
    reason: note ? `${note} · ${base.reason}` : base.reason,
  }
}

/** Shown in the app when the cloud model path fails — keep neutral (no vendor/quota wording). */
function userFacingOnlineAiUnavailable() {
  return 'Online AI is not available.'
}

function normalizeGeminiKeys(opts) {
  if (Array.isArray(opts.geminiApiKeys) && opts.geminiApiKeys.length) {
    return opts.geminiApiKeys.map((k) => String(k).trim()).filter(Boolean)
  }
  const one = String(opts.geminiApiKey || '').trim()
  return one ? [one] : []
}

/**
 * Rule layer + optional Gemini JSON classify (minimal REST calls: up to 2 per key, 1 model).
 * @param {{ message: string, geminiApiKeys?: string[], geminiApiKey?: string, geminiModel?: string }} opts
 */
export async function runCheckScam(opts) {
  const message = String(opts.message || '').trim()
  if (!message) {
    return { ok: false, status: 400, body: { error: 'Missing field: message' } }
  }

  if (CACHE_TTL_MS > 0) {
    const hit = checkScamCache.get(checkScamCacheKey(message))
    if (hit && hit.exp > Date.now()) {
      return { ok: true, body: JSON.parse(JSON.stringify(hit.body)) }
    }
  }

  const remember = (body) => {
    if (CACHE_TTL_MS > 0) {
      checkScamCachePrune()
      checkScamCache.set(checkScamCacheKey(message), {
        exp: Date.now() + CACHE_TTL_MS,
        body: JSON.parse(JSON.stringify(body)),
      })
    }
    return body
  }

  const ruleScore = ruleEngine(message)
  if (ruleScore > RULE_SKIP_GEMINI_THRESHOLD) {
    return {
      ok: true,
      body: remember({
        label: 'Scam',
        scam_score: ruleScore,
        confidence: ruleScore,
        reason: 'High-risk keywords detected',
        scam_type: 'Rule-Based',
        source: 'rule',
        tier: 'strong',
      }),
    }
  }

  const keys = normalizeGeminiKeys(opts)

  if (!keys.length) {
    return {
      ok: true,
      body: remember(
        fallbackWithNote(message, 'Online AI is not configured.'),
      ),
    }
  }

  const prompt = buildGeminiPrompt(message)
  const attempts = []
  let lastErr = ''
  let text = ''

  const modelId = String(opts.geminiModel || 'gemini-2.0-flash').trim()
  const logCalls = String(process.env.GEMINI_LOG_CALLS || '').trim() === '1'
  if (logCalls) {
    console.log(`[check-scam] Gemini REST only (model=${modelId}, keys=${keys.length}, max ${keys.length * 2} calls)`)
  }

  for (let ki = 0; ki < keys.length; ki++) {
    const key = keys[ki]
    const keyTag = `key${ki + 1}/${keys.length}`
    for (const jsonMime of [true, false]) {
      try {
        text = await geminiGenerateViaRest(key, modelId, prompt, jsonMime)
        if (text) break
      } catch (e) {
        lastErr = e instanceof Error ? e.message : String(e)
        attempts.push(`${keyTag} REST(json=${jsonMime}): ${lastErr}`)
      }
    }
    if (text) break
  }

  if (!text) {
    console.error('[check-scam] Gemini REST failed:', attempts.join(' | '))
    console.error('[check-scam] Last error (internal):', lastErr)
    return {
      ok: true,
      body: remember(fallbackWithNote(message, userFacingOnlineAiUnavailable())),
    }
  }

  try {
    const parsed = parseModelJson(text)
    return { ok: true, body: remember(bodyFromParsed(parsed, ruleScore)) }
  } catch {
    console.warn('[check-scam] Bad JSON from model, raw:', text.slice(0, 300))
    return {
      ok: true,
      body: remember(fallbackWithNote(message, userFacingOnlineAiUnavailable())),
    }
  }
}
