import axios from 'axios'

const DEFAULT_HF_URL =
  'https://api-inference.huggingface.co/models/mrm8488/bert-tiny-finetuned-sms-spam-detection'

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n))
}

function hfAuthToken() {
  return String(process.env.HF_TOKEN || process.env.HF_API_TOKEN || '').trim()
}

/**
 * Layer 1: keyword rule engine (no network).
 * Keywords: otp, urgent, arrest, bank, pay, police
 */
export function ruleEngine(text) {
  let score = 0
  const lower = String(text || '').toLowerCase()

  if (lower.includes('otp')) score += 30
  if (lower.includes('urgent')) score += 20
  if (lower.includes('arrest')) score += 40
  if (lower.includes('bank')) score += 20
  if (lower.includes('pay')) score += 20
  if (lower.includes('police')) score += 25

  return clamp(score, 0, 100)
}

/**
 * Phrase-level explanations for UI (independent of ML score).
 * @param {string} text
 * @returns {string[]}
 */
export function analyzeScamDetails(text) {
  const lower = String(text || '').toLowerCase()
  const reasons = []

  if (lower.includes('otp') || lower.includes('password')) {
    reasons.push('Requests sensitive information (OTP/password)')
  }
  if (lower.includes('urgent') || lower.includes('immediately')) {
    reasons.push('Creates urgency to pressure user')
  }
  if (lower.includes('blocked') || lower.includes('suspended')) {
    reasons.push('Threatens account suspension')
  }
  if (lower.includes('bank') || lower.includes('rbi')) {
    reasons.push('Impersonates financial authority')
  }
  if (lower.includes('pay') || lower.includes('transfer')) {
    reasons.push('Asks for money/payment')
  }
  if (lower.includes('arrest') || lower.includes('police')) {
    reasons.push('Uses fear tactics (legal/police threat)')
  }

  return reasons
}

function firstHfRow(data) {
  if (!data) return null
  let row = data
  if (Array.isArray(row) && row.length) {
    row = row[0]
    if (Array.isArray(row) && row.length) row = row[0]
  }
  return row && typeof row === 'object' ? row : null
}

/**
 * Layer 2: Hugging Face Inference API.
 * @param {string} message
 * @param {{ url?: string, token?: string, timeoutMs?: number }} [opts]
 */
export async function detectHF(message, opts = {}) {
  const url = String(opts.url || process.env.HF_SPAM_MODEL_URL || DEFAULT_HF_URL).trim()
  const token = String(opts.token ?? hfAuthToken()).trim()
  const timeoutMs = Math.max(3000, Number(opts.timeoutMs ?? process.env.HF_TIMEOUT_MS ?? 15000))

  if (!token) {
    throw new Error('HF_TOKEN (or HF_API_TOKEN) is not set')
  }

  const { data } = await axios.post(
    url,
    { inputs: String(message || '') },
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      timeout: timeoutMs,
    },
  )
  return data
}

function mapHfToResult(data, message) {
  const row = firstHfRow(data)
  const rawLabel = String(row?.label ?? '')
  const prob = clamp(Number(row?.score) || 0, 0, 1)
  const scamScore = clamp(Math.round(prob * 100), 0, 100)

  const isSpam = rawLabel === 'LABEL_1'
  const isHam = rawLabel === 'LABEL_0'

  let label = 'Safe'
  if (isSpam) label = 'Scam'
  else if (isHam) label = 'Safe'
  else if (/spam|scam/i.test(rawLabel)) label = 'Scam'

  const phraseReasons = analyzeScamDetails(message)
  const reason =
    phraseReasons.length > 0 ? phraseReasons.join('; ') : 'Detected using Hugging Face model'
  const reasons =
    phraseReasons.length > 0
      ? phraseReasons
      : [`Hugging Face: ${label} (${scamScore}% model confidence)`]

  return {
    label,
    scam_score: scamScore,
    scam_type: 'ML Model',
    reasons,
    reason,
    source: 'Hugging Face',
  }
}

/**
 * Layer 3: heuristic fallback when HF fails or token missing.
 */
export function fallbackAI(text) {
  const lower = String(text || '').toLowerCase()
  let score = 50

  if (lower.includes('otp')) score += 20
  if (lower.includes('urgent')) score += 15
  if (lower.includes('immediately')) score += 10
  if (lower.includes('arrest') || lower.includes('police')) score += 25
  if (lower.includes('bank')) score += 10
  if (lower.includes('pay')) score += 10

  score = clamp(score, 0, 100)
  const reasons = analyzeScamDetails(text)
  const base = 'Heuristic scoring (online model unavailable)'
  const allReasons = reasons.length > 0 ? [base, ...reasons] : [base]

  return {
    label: score > 70 ? 'Scam' : 'Suspicious',
    scam_score: score,
    scam_type: 'Fallback AI',
    reasons: allReasons,
    reason: allReasons.join('; '),
    source: 'Fallback AI',
  }
}

/**
 * Full pipeline: rules (>70) → Hugging Face → fallback (always returns a body).
 * @param {string} message
 */
export async function detectMessage(message) {
  const text = String(message || '').trim()

  const ruleScore = ruleEngine(text)
  if (ruleScore > 70) {
    const reasons = analyzeScamDetails(text)
    const head = ['High-risk keywords detected by rule engine']
    const allReasons = reasons.length > 0 ? [...head, ...reasons] : head
    return {
      label: 'Scam',
      scam_score: ruleScore,
      scam_type: 'Rule-Based',
      reasons: allReasons,
      reason: allReasons.join('; '),
      source: 'Rule Engine',
    }
  }

  try {
    const hf = await detectHF(text)
    return mapHfToResult(hf, text)
  } catch (err) {
    console.warn('[scamDetector] HF unavailable, using fallback:', err instanceof Error ? err.message : err)
    return fallbackAI(text)
  }
}
