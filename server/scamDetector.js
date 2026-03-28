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

function mapHfToResult(data) {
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

  return {
    label,
    scam_score: scamScore,
    scam_type: 'ML Model',
    reason: 'Detected using Hugging Face model',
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
  return {
    label: score > 70 ? 'Scam' : 'Suspicious',
    scam_score: score,
    scam_type: 'Fallback AI',
    reason: 'Detected using heuristic analysis',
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
    return {
      label: 'Scam',
      scam_score: ruleScore,
      scam_type: 'Rule-Based',
      reason: 'High-risk keywords detected',
      source: 'Rule Engine',
    }
  }

  try {
    const hf = await detectHF(text)
    return mapHfToResult(hf)
  } catch (err) {
    console.warn('[scamDetector] HF unavailable, using fallback:', err instanceof Error ? err.message : err)
    return fallbackAI(text)
  }
}
