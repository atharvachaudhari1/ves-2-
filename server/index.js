import express from 'express'
import dotenv from 'dotenv'
import multer from 'multer'
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'

const execFileAsync = promisify(execFile)

const __dirname = dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: join(__dirname, '.env') })
dotenv.config()

const app = express()
app.use(express.json({ limit: '3mb' }))

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 6 * 1024 * 1024 }, // 6MB
})

const PORT = Number(process.env.PORT || 3001)
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || ''
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.0-flash'
const HF_ENDPOINT_URL = String(process.env.HF_ENDPOINT_URL || '').trim()
const HF_API_TOKEN = String(process.env.HF_API_TOKEN || '').trim()
const HF_TIMEOUT_MS = Math.max(1000, Number(process.env.HF_TIMEOUT_MS || 5000))
const SCAM_ML_API_URL = String(process.env.SCAM_ML_API_URL || '').trim()
const SCAM_ML_TIMEOUT_MS = Math.max(1000, Number(process.env.SCAM_ML_TIMEOUT_MS || 3500))

let pdflatexCache = null

async function isPdflatexAvailable() {
  if (pdflatexCache !== null) return pdflatexCache
  try {
    await execFileAsync('pdflatex', ['--version'], {
      timeout: 10000,
      windowsHide: true,
      maxBuffer: 1024 * 1024,
    })
    pdflatexCache = true
  } catch {
    pdflatexCache = false
  }
  return pdflatexCache
}

async function compileLatexToPdfBuffer(latex) {
  const dir = await mkdtemp(join(tmpdir(), 'sw3-tex-'))
  const base = 'shieldwatch-report'
  const texPath = join(dir, `${base}.tex`)
  await writeFile(texPath, latex, 'utf8')
  const args = ['-interaction=nonstopmode', `-output-directory=${dir}`, texPath]
  try {
    for (let i = 0; i < 2; i++) {
      await execFileAsync('pdflatex', args, {
        timeout: 120000,
        windowsHide: true,
        maxBuffer: 20 * 1024 * 1024,
      })
    }
    const pdfPath = join(dir, `${base}.pdf`)
    const pdf = await readFile(pdfPath)
    await rm(dir, { recursive: true, force: true })
    return pdf
  } catch (e) {
    try {
      await rm(dir, { recursive: true, force: true })
    } catch {
      /* ignore */
    }
    throw e
  }
}

const SYSTEM_PROMPT = `You are SW3 Shield, an AI safety system protecting Indian users from "digital arrest" and impersonation scams.

Digital arrest scams: fraudsters impersonate CBI, ED, NIA, TRAI, Customs, Police — via WhatsApp/SMS/voice — threatening arrest/legal action unless the victim pays immediately.

LANGUAGES (English + major Indian languages):
English, Hindi (Devanagari), Bengali, Marathi, Tamil, Telugu, Kannada, Malayalam, Gujarati, Punjabi, Odia, Assamese.

MULTILINGUAL: The user message may be in any of the above languages, or mixed (Hinglish / transliteration). Understand all equally.

Output language:
"summary" MUST be written in the same language/script as the user input (dominant language if mixed).
Use flags/signals labels in English unless the user input is entirely non-English and you strongly need localization.

Analyze the message and respond ONLY with a JSON object in this exact format:
{
  "risk": "safe" | "warning" | "danger",
  "riskScore": 0-100,
  "summary": "One sentence",
  "flags": ["short_flag"],
  "signals": [
    {"icon":"emoji","label":"signal name","detail":"brief detail"}
  ],
  "showAlert": true | false
}

Rules:
- safe: 0-30 — normal transactional / personal text, no coercion
- warning: 31-69 — urgency, vague legal claims, or phishing tone without a clear arrest+payment combo
- danger: 70-100 — impersonation + (arrest/warrant/FIR/court OR money laundering story) + (payment/transfer/UPI/₹ demand OR isolation like "do not tell family")

showAlert must be true ONLY for danger.

Detect signals:
CBI/ED/TRAI/Police impersonation; warrant/FIR/court; money laundering/hawala/NDA/NDPS; ₹ amounts/UPI/payment/transfer; urgency deadlines; "do not tell family" / screen share; multilingual keyword matches (native scripts and transliteration).
`

function parseJsonFromModel(raw) {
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

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n))
}

function riskFromScore(score) {
  if (score >= 70) return 'danger'
  if (score >= 36) return 'warning'
  return 'safe'
}

function mergeUniqueLabels(arrA, arrB) {
  const m = new Map()
  ;[...(arrA || []), ...(arrB || [])].forEach((x) => {
    if (!x) return
    const key = typeof x === 'string' ? x : x.label
    if (!key) return
    m.set(key, x)
  })
  return Array.from(m.values())
}

function runRegexScorer(rawText) {
  const text = rawText || ''
  const lower = text.toLowerCase()

  let score = 0
  const flags = []
  const signals = []

  const add = ({ match, w, flag, icon, label, detail }) => {
    if (!match) return
    score += w
    if (flag && !flags.includes(flag)) flags.push(flag)
    if (label && !signals.find((s) => s.label === label)) {
      signals.push({ icon, label, detail })
    }
  }

  add({
    match: /\b(cbi|e\.?\s*d\.?|nia|trai|customs|cyber\s*cell|directorate\s*of\s*enforcement|telecom\s*regulatory\s*authority)\b/i.test(
      text,
    ),
    w: 16,
    flag: 'agency_name',
    icon: '🏛️',
    label: 'Agency impersonation',
    detail: 'References Indian enforcement/regulator naming',
  })

  add({
    match: /(warrant|arrest|fir\b|court\s*order|money\s*laundering|hawala|ndps|गिरफ्तार|वारंट|एफ\.?\s*आई\.?\s*आर)/i.test(
      text,
    ),
    w: 20,
    flag: 'legal_threat',
    icon: '⚖️',
    label: 'Legal threat language',
    detail: 'Arrest/warrant/FIR/court-order or laundering narrative',
  })

  add({
    match: /(aadhaar|aadhar|आधार|pan\s*card|p\.?\s*a\.?\s*n\.?)/i.test(text),
    w: 12,
    flag: 'id_abuse',
    icon: '🪪',
    label: 'ID abuse',
    detail: 'Aadhaar/PAN tied to coercion narrative',
  })

  add({
    match:
      /(₹|rs\.?\s*[0-9]|rupees?\s*[0-9]|रुपये?\s*[0-9]|[0-9]+\s*(thousand|lakh|crore)|upi\b|neft\b|imps\b|rtgs\b|bank\s*transfer|upi\s*transaction|भेज|ट्रांसफर|transfer\s*|pay\s*₹|pay\s*rupees?|send\s*money|make\s*payment|pay\s*now)/i.test(
        text,
      ) || /\bpayment\b/i.test(lower),
    w: 18,
    flag: 'payment',
    icon: '💸',
    label: 'Payment demand',
    detail: 'Requests money transfer/payment to avoid legal action',
  })

  add({
    match:
      /(do\s*not\s*tell|don't\s*tell|dont\s*tell|screen\s*share|share\s*screen|video\s*call|वीडियो\s*कॉल|किसी\s*को\s*मत|किसी\s*को\s*ना\s*बताओ|किसी\s*को\s*ना\s*बोलना)/i.test(
        text,
      ) ||
      /(परिवार|घरवाल|कुटुंब|কুটুম্ব|குடும்ப|குடும்பம்|కుటుంబ|ಕುಟುಂಬ|પરિવાર)\s*(mat\s*batana|na\s*batana|na\s*bolna|mat\s*bolna|do\s*nt\s*tell|dont\s*tell|don't\s*tell)/i.test(
        text,
      ),
    w: 14,
    flag: 'isolation',
    icon: '🔇',
    label: 'Isolation tactic',
    detail: 'Instructs victim not to tell family or to screen-share',
  })

  add({
    match: /(30\s*min|एक\s*घंटे|within\s*[0-9]+\s*(hour|minute)|last\s*warning|तुरंत|immediately\s*or)/i.test(
      text,
    ),
    w: 12,
    flag: 'urgency',
    icon: '⏱️',
    label: 'Artificial urgency',
    detail: 'Tight deadline, final notice, or immediate action demand',
  })

  // Very light scoring for policing context
  add({
    match: /(police\s*station|थाना|inspector|dsp\b|sp\b|थाना\s*प्रभारी)/i.test(text),
    w: 10,
    flag: 'police_pose',
    icon: '👮',
    label: 'Police pose',
    detail: 'Claims police rank/station context',
  })

  score = clamp(score, 0, 92)
  const risk = riskFromScore(score)

  const summaryParts = []
  if (flags.includes('agency_name')) summaryParts.push('agency impersonation')
  if (flags.includes('legal_threat')) summaryParts.push('legal threat language')
  if (flags.includes('payment')) summaryParts.push('payment demand')
  if (flags.includes('isolation')) summaryParts.push('isolation tactic')
  if (flags.includes('urgency')) summaryParts.push('urgency pressure')

  const summary =
    summaryParts.length > 0
      ? `Message contains ${summaryParts.join(', ')}. Proceed with caution via official channels.`
      : 'No strong scam indicators matched the local pattern rules.'

  return {
    regex: true,
    risk,
    riskScore: score,
    summary,
    flags,
    signals,
    showAlert: risk === 'danger',
  }
}

async function analyzeWithGemini(text) {
  const url =
    'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(GEMINI_MODEL) +
    ':generateContent?key=' +
    encodeURIComponent(GEMINI_API_KEY)

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [
        {
          role: 'user',
          parts: [{ text: `Analyze this message:\n\n${text}` }],
        },
      ],
      generationConfig: { temperature: 0.15, maxOutputTokens: 900 },
    }),
  })

  const data = await res.json()
  if (!res.ok || data.error) {
    const msg = data?.error?.message || `Gemini request failed (${res.status})`
    throw new Error(msg)
  }

  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || ''
  const parsed = parseJsonFromModel(raw)

  const riskScore = clamp(parseInt(parsed.riskScore, 10) || 0, 0, 100)
  const risk = parsed.risk || riskFromScore(riskScore)

  return {
    risk,
    riskScore,
    summary: String(parsed.summary || '').trim(),
    flags: Array.isArray(parsed.flags) ? parsed.flags.map(String) : [],
    signals: Array.isArray(parsed.signals) ? parsed.signals : [],
    showAlert: parsed.showAlert === true || parsed.risk === 'danger',
    regex: false,
  }
}

async function analyzeImageWithGemini({ base64, mimeType, filename }) {
  const url =
    'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(GEMINI_MODEL) +
    ':generateContent?key=' +
    encodeURIComponent(GEMINI_API_KEY)

  const IMAGE_SYSTEM_PROMPT = `You are SW3 Shield, an AI safety system protecting Indian users from digital fraud.

You will be given an image (or PDF page screenshot) that may contain:
- scam chats (WhatsApp/SMS/Instagram)
- fake "digital arrest" notices (CBI/ED/NIA/TRAI/Police)
- UPI/QR codes, payment requests, bank details
- phishing pages, OTP prompts, fake KYC pages
- courier/customs scams, parcel threats, malware download prompts

Return ONLY JSON in this exact format:
{
  "risk": "safe" | "warning" | "danger",
  "riskScore": 0-100,
  "summary": "One sentence in the dominant language seen in the image (or English if unclear).",
  "flags": ["short_flag"],
  "findings": [
    {"label":"Finding title","detail":"What you saw and why it matters"}
  ],
  "recommendedActions": ["short action"],
  "extractedIndicators": {
    "agencies": ["CBI","ED"],
    "phoneNumbers": ["+91..."],
    "urls": ["example.com"],
    "upis": ["name@bank"],
    "amounts": ["₹50,000"]
  }
}

Scoring rules (approx):
- danger (70-100): clear impersonation + coercion OR payment/UPI/QR request OR credential/OTP bait
- warning (36-69): suspicious link/QR/unknown sender urgency, but less explicit
- safe (0-35): normal benign content, no fraud patterns

Be conservative: do not invent text not present; if unreadable, state that clearly in findings.`

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: IMAGE_SYSTEM_PROMPT }] },
      contents: [
        {
          role: 'user',
          parts: [
            { text: `Analyze this file: ${filename || 'upload'}` },
            { inlineData: { mimeType, data: base64 } },
          ],
        },
      ],
      generationConfig: { temperature: 0.15, maxOutputTokens: 1100 },
    }),
  })

  const data = await res.json()
  if (!res.ok || data.error) {
    const msg = data?.error?.message || `Gemini request failed (${res.status})`
    throw new Error(msg)
  }

  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || ''
  const parsed = parseJsonFromModel(raw)

  const riskScore = clamp(parseInt(parsed.riskScore, 10) || 0, 0, 100)
  const risk = parsed.risk || riskFromScore(riskScore)

  return {
    risk,
    riskScore,
    summary: String(parsed.summary || '').trim(),
    flags: Array.isArray(parsed.flags) ? parsed.flags.map(String) : [],
    findings: Array.isArray(parsed.findings) ? parsed.findings : [],
    recommendedActions: Array.isArray(parsed.recommendedActions)
      ? parsed.recommendedActions.map(String).filter(Boolean)
      : [],
    extractedIndicators:
      parsed.extractedIndicators && typeof parsed.extractedIndicators === 'object' ? parsed.extractedIndicators : {},
  }
}

function mergeRegexAndNlp(regexResult, nlpResult) {
  const nlp = nlpResult || regexResult
  const regex = regexResult

  const combinedScore = Math.max(nlp.riskScore || 0, regex.riskScore || 0)
  const combinedRisk = nlp.risk === 'danger' || regex.risk === 'danger' ? 'danger' : riskFromScore(combinedScore)

  const showAlert = combinedRisk === 'danger'

  const flags = Array.from(new Set([...(nlp.flags || []), ...(regex.flags || [])]))
  const signals = mergeUniqueLabels(nlp.signals || [], regex.signals || []).filter(Boolean)

  const summary =
    (nlp.summary && nlp.summary.length > 0 ? nlp.summary : regex.summary) +
    (regex.riskScore >= 30 ? ' Local pattern rules also matched.' : '')

  return {
    risk: combinedRisk,
    riskScore: clamp(combinedScore, 0, 100),
    summary,
    flags,
    signals: signals.map((s) => ({
      icon: s.icon || '⚠️',
      label: s.label || 'Signal',
      detail: s.detail || '',
    })),
    showAlert,
  }
}

function scoreToRisk(score) {
  if (score >= 70) return 'danger'
  if (score >= 36) return 'warning'
  return 'safe'
}

function mlSignalsFromResult(result = {}) {
  const signals = []
  const category = String(result.category || '')
  const flags = Array.isArray(result.flags) ? result.flags.map(String) : []

  const add = (icon, label, detail) => {
    if (!signals.find((s) => s.label === label)) signals.push({ icon, label, detail })
  }

  if (category === 'digital_arrest') {
    add('🏛️', 'Digital arrest pattern', 'ML model matched authority-impersonation coercion patterns.')
  } else if (category === 'otp_fraud') {
    add('🔐', 'OTP fraud pattern', 'ML model matched account verification/OTP extraction patterns.')
  } else if (category === 'courier_scam') {
    add('📦', 'Courier scam pattern', 'ML model matched parcel/customs urgency scam language.')
  }

  if (flags.includes('urgency')) add('⏱️', 'Artificial urgency', 'Message pushes immediate action deadlines.')
  if (flags.includes('authority_impersonation')) add('👮', 'Authority impersonation', 'References police/government authority as pressure.')
  if (flags.includes('threat')) add('⚖️', 'Threat language', 'Includes arrest/legal-action style intimidation.')
  if (flags.includes('payment_demand')) add('💸', 'Payment demand', 'Asks for transfer/payment details.')
  return signals
}

function normalizeHfClassOutput(payload) {
  const arr0 = Array.isArray(payload?.[0]) ? payload[0] : Array.isArray(payload) ? payload : []
  if (!Array.isArray(arr0) || arr0.length === 0) return null
  const top = [...arr0]
    .map((x) => ({
      label: String(x?.label || '').toLowerCase(),
      score: Number(x?.score || 0),
    }))
    .sort((a, b) => b.score - a.score)[0]
  if (!top || !Number.isFinite(top.score)) return null
  return top
}

async function analyzeWithHuggingFace(text) {
  if (!HF_ENDPOINT_URL || !HF_API_TOKEN) return null
  const ctl = new AbortController()
  const timeout = setTimeout(() => ctl.abort(), HF_TIMEOUT_MS)
  try {
    const res = await fetch(HF_ENDPOINT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${HF_API_TOKEN}`,
      },
      body: JSON.stringify({ inputs: text }),
      signal: ctl.signal,
    })
    const data = await res.json()
    if (!res.ok) {
      const msg = data?.error || data?.message || `Hugging Face request failed (${res.status})`
      throw new Error(msg)
    }

    const top = normalizeHfClassOutput(data)
    if (!top) throw new Error('Unexpected Hugging Face response format')

    const isScamLabel =
      top.label.includes('scam') || top.label.includes('fraud') || top.label.includes('phish') || top.label === '1'
    const scamProb = isScamLabel ? top.score : 1 - top.score
    const score = clamp(Math.round((Number.isFinite(scamProb) ? scamProb : 0) * 100), 0, 100)
    const risk = scoreToRisk(score)

    const flags = []
    if (isScamLabel) flags.push('hf_scam_classifier')
    const signals = []
    if (isScamLabel) {
      signals.push({
        icon: '🤗',
        label: 'Hugging Face classifier',
        detail: 'Hosted NLP endpoint flagged this text as suspicious.',
      })
    }

    return {
      risk,
      riskScore: score,
      summary: isScamLabel
        ? `Hosted model flagged this as suspicious (${Math.round(scamProb * 100)}% confidence).`
        : 'Hosted model sees low scam probability for this message.',
      flags,
      signals,
      showAlert: risk === 'danger',
      mlMeta: {
        label: top.label,
        latencyMs: 0,
        source: 'huggingface',
      },
    }
  } finally {
    clearTimeout(timeout)
  }
}

async function analyzeWithScamMl(text) {
  if (!SCAM_ML_API_URL) return null

  const ctl = new AbortController()
  const timeout = setTimeout(() => ctl.abort(), SCAM_ML_TIMEOUT_MS)
  try {
    const res = await fetch(SCAM_ML_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, language: 'auto' }),
      signal: ctl.signal,
    })
    const data = await res.json()
    if (!res.ok) {
      const msg = data?.detail || data?.error || `Scam ML request failed (${res.status})`
      throw new Error(msg)
    }

    const scamProb = Number(data?.score)
    const score = Number.isFinite(scamProb) ? clamp(Math.round(scamProb * 100), 0, 100) : 0
    const risk = scoreToRisk(score)
    const flags = []
    if (data?.category && data.category !== 'safe') flags.push(String(data.category))
    for (const f of Array.isArray(data?.flags) ? data.flags : []) {
      flags.push(String(f))
    }

    const summary =
      data?.label === 'scam'
        ? `ML classifier flagged this as suspicious (${String(data?.category || 'scam')}).`
        : 'ML classifier sees low scam probability for this message.'

    return {
      risk,
      riskScore: score,
      summary,
      flags: Array.from(new Set(flags)),
      signals: mlSignalsFromResult(data),
      showAlert: risk === 'danger',
      mlMeta: {
        label: String(data?.label || ''),
        latencyMs: Number(data?.latency_ms || 0),
      },
    }
  } finally {
    clearTimeout(timeout)
  }
}

function mergeWithMl(baseResult, mlResult) {
  if (!mlResult) return baseResult
  const combinedScore = Math.max(baseResult?.riskScore || 0, mlResult.riskScore || 0)
  const combinedRisk =
    baseResult?.risk === 'danger' || mlResult.risk === 'danger' ? 'danger' : riskFromScore(combinedScore)
  const combinedSignals = mergeUniqueLabels(baseResult?.signals || [], mlResult.signals || []).filter(Boolean)
  const combinedFlags = Array.from(new Set([...(baseResult?.flags || []), ...(mlResult.flags || [])]))
  const summary = mlResult.riskScore >= baseResult.riskScore ? mlResult.summary : baseResult.summary

  return {
    risk: combinedRisk,
    riskScore: clamp(combinedScore, 0, 100),
    summary,
    flags: combinedFlags,
    signals: combinedSignals.map((s) => ({
      icon: s.icon || '⚠️',
      label: s.label || 'Signal',
      detail: s.detail || '',
    })),
    showAlert: combinedRisk === 'danger',
  }
}

app.post('/api/analyze', async (req, res) => {
  try {
    const text = String(req.body?.text || '').trim()
    if (!text) {
      return res.status(400).json({ error: 'Missing field: text' })
    }

    const regexResult = runRegexScorer(text)
    let mlResult = null
    // Preferred order: Hugging Face hosted endpoint -> optional SCAM_ML_API_URL service.
    if (HF_ENDPOINT_URL && HF_API_TOKEN) {
      try {
        mlResult = await analyzeWithHuggingFace(text)
      } catch (hfErr) {
        console.warn('Hugging Face analyze failed:', hfErr?.message || hfErr)
      }
    }
    try {
      if (!mlResult) mlResult = await analyzeWithScamMl(text)
    } catch (mlErr) {
      console.warn('Scam ML analyze failed:', mlErr?.message || mlErr)
    }

    // If no key, use regex and (if configured) local ML service.
    if (!GEMINI_API_KEY) {
      return res.json(mergeWithMl(regexResult, mlResult))
    }

    const nlpResult = await analyzeWithGemini(text)
    const merged = mergeRegexAndNlp(regexResult, nlpResult)
    return res.json(mergeWithMl(merged, mlResult))
  } catch (err) {
    console.error('Analyze error:', err)
    // Fail-safe: never block user by crashing
    const regexResult = runRegexScorer(String(req.body?.text || ''))
    return res.status(200).json({
      risk: regexResult.risk,
      riskScore: regexResult.riskScore,
      summary: 'NLP analysis failed; local pattern rules were applied instead.',
      flags: regexResult.flags,
      signals: regexResult.signals,
      showAlert: regexResult.showAlert,
    })
  }
})

app.post('/api/analyze-image', upload.single('file'), async (req, res) => {
  try {
    const file = req.file
    if (!file) return res.status(400).json({ error: 'Missing file upload (field name: file)' })

    const mimeType = String(file.mimetype || '')
    const allowed = new Set([
      'image/png',
      'image/jpeg',
      'image/jpg',
      'image/webp',
      'image/gif',
      'application/pdf',
    ])
    if (!allowed.has(mimeType)) {
      return res.status(415).json({
        error: `Unsupported file type: ${mimeType || 'unknown'}. Allowed: PNG, JPG/JPEG, WEBP, GIF, PDF.`,
      })
    }

    if (!GEMINI_API_KEY) {
      return res.json({
        risk: 'warning',
        riskScore: 45,
        summary: 'Image analysis requires Gemini to be enabled on the backend.',
        flags: ['gemini_disabled'],
        findings: [{ label: 'AI analysis disabled', detail: 'Set GEMINI_API_KEY in server/.env and restart the server.' }],
        recommendedActions: ['Enable Gemini on backend', 'If urgent, call 1930 and avoid sharing OTP/UPI details'],
        extractedIndicators: {},
      })
    }

    const base64 = Buffer.from(file.buffer).toString('base64')
    const report = await analyzeImageWithGemini({
      base64,
      mimeType,
      filename: file.originalname,
    })

    return res.json(report)
  } catch (e) {
    return res.status(500).json({ error: e instanceof Error ? e.message : 'Unknown error' })
  }
})

app.post('/api/report/compile-pdf', async (req, res) => {
  try {
    const latex = String(req.body?.latex ?? '')
    if (!latex.trim()) {
      return res.status(400).json({ error: 'Missing latex' })
    }
    if (!(await isPdflatexAvailable())) {
      return res.status(422).json({
        error: 'pdflatex_not_available',
        message:
          'pdflatex not found. Install MiKTeX or TeX Live and add pdflatex to PATH, or use the browser PDF export.',
      })
    }
    const pdf = await compileLatexToPdfBuffer(latex)
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', 'attachment; filename="shieldwatch-report.pdf"')
    return res.send(pdf)
  } catch (e) {
    console.warn('[SW3] LaTeX compile failed:', e?.message || e)
    return res.status(422).json({
      error: 'latex_compile_failed',
      message: e instanceof Error ? e.message : 'pdflatex failed',
    })
  }
})

app.get('/api/health', async (_req, res) => {
  res.json({
    ok: true,
    geminiEnabled: Boolean(GEMINI_API_KEY),
    model: GEMINI_MODEL,
    hfConfigured: Boolean(HF_ENDPOINT_URL && HF_API_TOKEN),
    hfEndpointUrl: HF_ENDPOINT_URL || null,
    scamMlConfigured: Boolean(SCAM_ML_API_URL),
    scamMlApiUrl: SCAM_ML_API_URL || null,
    pdflatex: await isPdflatexAvailable(),
  })
})

app.listen(PORT, () => {
  console.log(`[SW3] API server listening on http://localhost:${PORT}`)
})

