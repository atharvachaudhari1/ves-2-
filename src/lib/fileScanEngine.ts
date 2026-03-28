/**
 * Browser-side file scan: structure, content heuristics, and format-specific probes.
 * Not a substitute for desktop AV — scores are transparent and rule-based.
 */

export type FindingSeverity = 'info' | 'low' | 'medium' | 'high' | 'critical'

export type FileScanFinding = {
  severity: FindingSeverity
  category: string
  title: string
  detail: string
  evidence?: string
}

export type FileScanStage = {
  label: string
  status: 'ok' | 'warning' | 'alert'
  detail: string
}

export type FileScanReport = {
  verdict: 'clean' | 'suspicious' | 'malicious'
  score: number
  sha256: string
  reputationHit: boolean
  fileName: string
  sizeBytes: number
  detectedFormat: string
  extension: string
  mimeHint: string
  extensionMismatch: boolean
  entropyBits: number | null
  findings: FileScanFinding[]
  stages: FileScanStage[]
  recommendations: string[]
}

/** Demo-only blocklist (deterministic; safe placeholders). */
export const DEMO_REPUTATION_HASHES = new Set<string>([
  '0f1e2d3c4b5a69788796a5b4c3d2e1f00112233445566778899aabbccddeeff0',
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
])

const BINARY_PROBE_MAX = 4 * 1024 * 1024
const TEXT_PROBE_MAX = 2 * 1024 * 1024
const STRING_EXTRACT_MAX = 65536

const DANGEROUS_EXT = new Set([
  'exe',
  'scr',
  'bat',
  'cmd',
  'com',
  'pif',
  'js',
  'jse',
  'vbs',
  'vbe',
  'wsf',
  'msi',
  'dll',
  'ps1',
  'psm1',
  'jar',
  'app',
  'deb',
  'rpm',
])

const SPOOF_EXT = new Set(['pdf', 'doc', 'docx', 'xls', 'xlsx', 'png', 'jpg', 'jpeg', 'gif', 'zip', 'txt', 'svg', 'mp4'])

function extensionOf(name: string): string {
  const base = name.split(/[/\\]/).pop() || name
  const i = base.lastIndexOf('.')
  return i >= 0 ? base.slice(i + 1).toLowerCase() : ''
}

function shannonEntropy(chunk: Uint8Array): number {
  if (chunk.length === 0) return 0
  const counts = new Uint32Array(256)
  for (let i = 0; i < chunk.length; i++) counts[chunk[i]]++
  let h = 0
  const n = chunk.length
  for (let b = 0; b < 256; b++) {
    const c = counts[b]
    if (!c) continue
    const p = c / n
    h -= p * Math.log2(p)
  }
  return h
}

export function sniffFormat(bytes: Uint8Array): {
  label: string
  mimeHint: string
} {
  if (bytes.length < 2) return { label: 'empty_or_tiny', mimeHint: 'application/octet-stream' }
  if (bytes[0] === 0x4d && bytes[1] === 0x5a) return { label: 'pe_portable_executable', mimeHint: 'application/x-msdownload' }
  if (bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46)
    return { label: 'elf_binary', mimeHint: 'application/x-executable' }
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07))
    return { label: 'zip_based_archive', mimeHint: 'application/zip' }
  if (bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)
    return { label: 'pdf_document', mimeHint: 'application/pdf' }
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a)
    return { label: 'png_image', mimeHint: 'image/png' }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return { label: 'jpeg_image', mimeHint: 'image/jpeg' }
  if (bytes.length >= 6 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38)
    return { label: 'gif_image', mimeHint: 'image/gif' }

  const head = Math.min(4096, bytes.length)
  let printable = 0
  let nulls = 0
  for (let i = 0; i < head; i++) {
    const b = bytes[i]
    if (b === 0) nulls++
    if (b === 9 || b === 10 || b === 13 || (b >= 32 && b < 127)) printable++
  }
  const ratio = printable / head
  if (ratio > 0.92 && nulls / head < 0.01) {
    const dec = new TextDecoder('utf-8', { fatal: false })
    const sample = dec.decode(bytes.slice(0, head))
    const lower = sample.slice(0, 800).toLowerCase()
    if (lower.includes('<!doctype html') || lower.includes('<html')) return { label: 'html_markup', mimeHint: 'text/html' }
    if (lower.trimStart().startsWith('<?xml')) return { label: 'xml_markup', mimeHint: 'application/xml' }
    return { label: 'utf8_text_or_data', mimeHint: 'text/plain' }
  }
  return { label: 'binary_unknown', mimeHint: 'application/octet-stream' }
}

function doubleExtensionRisk(name: string): boolean {
  const base = name.split(/[/\\]/).pop() || name
  const parts = base.split('.')
  if (parts.length < 3) return false
  const last = parts[parts.length - 1].toLowerCase()
  const second = parts[parts.length - 2].toLowerCase()
  return DANGEROUS_EXT.has(last) && SPOOF_EXT.has(second)
}

function formatMismatch(ext: string, formatLabel: string): { mismatch: boolean; hint: string | null } {
  const map: Record<string, string[]> = {
    pdf: ['pdf_document'],
    exe: ['pe_portable_executable'],
    dll: ['pe_portable_executable'],
    js: ['utf8_text_or_data', 'html_markup'],
    html: ['html_markup'],
    htm: ['html_markup'],
    zip: ['zip_based_archive'],
    png: ['png_image'],
    jpg: ['jpeg_image'],
    jpeg: ['jpeg_image'],
    gif: ['gif_image'],
  }
  if (!ext) return { mismatch: false, hint: null }
  const expect = map[ext]
  if (!expect) return { mismatch: false, hint: null }
  if (!expect.includes(formatLabel)) {
    return {
      mismatch: true,
      hint: `Extension .${ext} usually matches ${expect.join('/')} but probe saw "${formatLabel}".`,
    }
  }
  return { mismatch: false, hint: null }
}

function latin1Slice(bytes: Uint8Array, max: number): string {
  const n = Math.min(bytes.length, max)
  let s = ''
  for (let i = 0; i < n; i++) s += String.fromCharCode(bytes[i])
  return s
}

function analyzeTextContent(text: string, findings: FileScanFinding[], addScore: (n: number) => void) {
  const t = text

  const patterns: { re: RegExp; title: string; detail: string; sev: FindingSeverity; weight: number }[] = [
    { re: /<script[\s>]/i, title: 'HTML script tag', detail: 'Markup contains an embedded script block — inspect before opening offline.', sev: 'high', weight: 28 },
    { re: /javascript:/i, title: 'javascript: URL or handler', detail: 'Strings reference javascript: — often used in HTML phishing or exploits.', sev: 'high', weight: 24 },
    { re: /data:text\/html/i, title: 'data: HTML payload', detail: 'Data-URI HTML can load pages without a network request.', sev: 'high', weight: 26 },
    { re: /\beval\s*\(/i, title: 'eval() call', detail: 'Dynamic code execution pattern common in malware droppers and obfuscated JS.', sev: 'high', weight: 22 },
    { re: /\bFunction\s*\(\s*["'][^"']+["']\s*\)/i, title: 'Dynamic Function constructor', detail: 'Constructed functions may hide malicious logic.', sev: 'medium', weight: 16 },
    { re: /\batob\s*\(/i, title: 'Base64 decode (atob)', detail: 'Often chained with eval to unpack payloads.', sev: 'medium', weight: 12 },
    { re: /document\.write\s*\(/i, title: 'document.write', detail: 'Legacy DOM write — sometimes abused to inject markup.', sev: 'low', weight: 8 },
    { re: /powershell(?:\.exe)?[^\n]*-enc/i, title: 'Encoded PowerShell', detail: 'Encoded command lines are a common staging pattern.', sev: 'critical', weight: 34 },
    { re: /cmd\.exe|\/bin\/bash|\/bin\/sh\b/i, title: 'Shell invocation', detail: 'References to system shells in a user file merit review.', sev: 'high', weight: 20 },
    { re: /wscript\.shell|createobject\s*\(\s*["']wscript/i, title: 'Windows scripting (COM)', detail: 'VB/JScript automation objects often used by malware.', sev: 'high', weight: 26 },
    { re: /\.onion\b/i, title: 'Onion (Tor) reference', detail: 'May indicate anonymous infrastructure — context-dependent.', sev: 'medium', weight: 14 },
    { re: /blob:/i, title: 'blob: URL', detail: 'Can hold in-memory objects in browsers; unusual in saved files.', sev: 'low', weight: 6 },
  ]

  for (const p of patterns) {
    if (p.re.test(t)) {
      const m = t.match(p.re)
      findings.push({
        severity: p.sev,
        category: 'content',
        title: p.title,
        detail: p.detail,
        evidence: m ? m[0].slice(0, 120) : undefined,
      })
      addScore(p.weight)
    }
  }

  const urlHits = [...t.matchAll(/\bhttps?:\/\/[^\s"'<>]{6,200}/gi)].slice(0, 40)
  if (urlHits.length > 12) {
    findings.push({
      severity: 'medium',
      category: 'content',
      title: 'Many embedded HTTP(S) URLs',
      detail: `${urlHits.length} URLs detected in the scanned excerpt — inspect for phishing or redirect chains.`,
    })
    addScore(14)
  }

  const ipUrl = /\bhttps?:\/\/\d{1,3}(?:\.\d{1,3}){3}\b/.test(t)
  if (ipUrl) {
    findings.push({
      severity: 'medium',
      category: 'content',
      title: 'URL uses raw IP host',
      detail: 'Direct IP links are common in phishing and C2 staging.',
      evidence: t.match(/\bhttps?:\/\/\d{1,3}(?:\.\d{1,3}){3}\b/i)?.[0],
    })
    addScore(16)
  }
}

function analyzePdfRaw(chunk: Uint8Array, findings: FileScanFinding[], addScore: (n: number) => void) {
  const raw = latin1Slice(chunk, Math.min(chunk.length, BINARY_PROBE_MAX)).toLowerCase()
  const pdfPlugins: [RegExp, string, string, FindingSeverity, number][] = [
    [/\/javascript\b/i, 'PDF /JavaScript', 'PDFs can embed JavaScript executed by some viewers — inspect source.', 'high', 30],
    [/\/openaction\b/i, 'PDF OpenAction', 'Automatic action on open — used legitimately and in malicious PDFs.', 'medium', 18],
    [/\/launch\b/i, 'PDF Launch', 'Can trigger external programs on some viewers.', 'high', 28],
    [/\/richmedia\b/i, 'PDF RichMedia', 'Embedded rich content expands attack surface.', 'medium', 14],
    [/\/aa\b/i, 'PDF additional actions', 'Additional actions beyond standard open — review if untrusted.', 'low', 10],
    [/\/embeddedfile/i, 'PDF embedded file', 'Attachment inside PDF — treat like email attachments.', 'medium', 16],
  ]
  for (const [re, title, detail, sev, w] of pdfPlugins) {
    if (re.test(raw)) {
      findings.push({ severity: sev, category: 'format', title, detail })
      addScore(w)
    }
  }
}

export function analyzeFileForScan(file: File, buffer: ArrayBuffer, sha256: string): FileScanReport {
  const findings: FileScanFinding[] = []
  const stages: FileScanStage[] = []
  let score = 0
  const addScore = (n: number) => {
    score += n
  }

  const bytes = new Uint8Array(buffer)
  const ext = extensionOf(file.name)
  const { label: formatLabel, mimeHint } = sniffFormat(bytes)

  stages.push({
    label: 'Cryptographic fingerprint',
    status: 'ok',
    detail: `SHA-256 computed (${sha256.length} hex chars). Compared against local demo reputation list only.`,
  })

  stages.push({
    label: 'Format & container',
    status: 'ok',
    detail: `Probe: ${formatLabel.replace(/_/g, ' ')} · MIME hint: ${mimeHint}`,
  })

  const reputationHit = DEMO_REPUTATION_HASHES.has(sha256)
  if (reputationHit) {
    findings.push({
      severity: 'critical',
      category: 'reputation',
      title: 'Demo reputation match',
      detail: 'This hash matches a built-in demo “known-bad” entry used for UI testing. In production you would query a real threat intel feed.',
      evidence: sha256.slice(0, 24) + '…',
    })
    addScore(95)
    stages.push({
      label: 'Reputation',
      status: 'alert',
      detail: 'Hash matched demo blocklist.',
    })
  } else {
    stages.push({
      label: 'Reputation',
      status: 'ok',
      detail: 'No demo blocklist hit — unknown files can still be malicious.',
    })
  }

  if (formatLabel === 'pe_portable_executable') {
    findings.push({
      severity: 'high',
      category: 'format',
      title: 'Windows PE executable',
      detail: 'Portable Executable headers detected. Treat as runnable code; only execute from trusted publishers.',
    })
    addScore(45)
    stages[1].status = 'warning'
    stages[1].detail += ' — Executable format.'
  }

  if (formatLabel === 'elf_binary') {
    findings.push({
      severity: 'high',
      category: 'format',
      title: 'ELF binary',
      detail: 'Linux/Unix executable or shared object format detected.',
    })
    addScore(40)
    stages[1].status = 'warning'
  }

  if (formatLabel === 'zip_based_archive') {
    findings.push({
      severity: 'info',
      category: 'format',
      title: 'Zip-based container',
      detail: 'Office files, APKs, and JARs use zip structure — scan inner contents separately if possible.',
    })
    addScore(4)
  }

  if (DANGEROUS_EXT.has(ext) && formatLabel !== 'pe_portable_executable' && ext !== 'js') {
    findings.push({
      severity: 'medium',
      category: 'metadata',
      title: 'Dangerous extension',
      detail: `File ends with .${ext}, which commonly denotes executable or script types.`,
    })
    addScore(22)
  }

  if (doubleExtensionRisk(file.name)) {
    findings.push({
      severity: 'high',
      category: 'metadata',
      title: 'Possible double extension (spoofed type)',
      detail: 'Name pattern suggests a harmless type before a dangerous extension — classic malware trick.',
      evidence: file.name,
    })
    addScore(35)
    stages.push({ label: 'Filename heuristics', status: 'alert', detail: 'Double-extension pattern detected.' })
  } else {
    stages.push({ label: 'Filename heuristics', status: 'ok', detail: 'No classic double-extension pattern in name.' })
  }

  const { mismatch, hint } = formatMismatch(ext, formatLabel)
  let extensionMismatch = mismatch
  if (mismatch && hint) {
    findings.push({
      severity: 'high',
      category: 'metadata',
      title: 'Extension does not match content probe',
      detail: hint,
    })
    addScore(30)
    stages[1].status = stages[1].status === 'ok' ? 'warning' : 'alert'
  }

  const entChunk = bytes.slice(0, Math.min(bytes.length, 65536))
  const entropyBits = entChunk.length >= 256 ? shannonEntropy(entChunk) : null
  if (entropyBits != null && formatLabel === 'pe_portable_executable' && entropyBits > 7.6) {
    findings.push({
      severity: 'medium',
      category: 'content',
      title: 'High entropy in executable (possible packing)',
      detail: `Shannon entropy ≈ ${entropyBits.toFixed(2)} bits/byte on first 64 KiB — packed or encrypted sections are common in malware (also in some legitimate protectors).`,
    })
    addScore(18)
    stages.push({ label: 'Entropy', status: 'warning', detail: `High entropy (${entropyBits.toFixed(2)} bits/byte).` })
  } else if (entropyBits != null) {
    stages.push({
      label: 'Entropy',
      status: 'ok',
      detail: `Sample entropy ${entropyBits.toFixed(2)} bits/byte (informational).`,
    })
  }

  if (formatLabel === 'pdf_document') {
    const pdfBefore = findings.length
    analyzePdfRaw(bytes, findings, addScore)
    const pdfAdded = findings.slice(pdfBefore)
    const pdfStatus: FileScanStage['status'] = pdfAdded.some((f) => f.severity === 'critical' || f.severity === 'high')
      ? 'alert'
      : pdfAdded.length
        ? 'warning'
        : 'ok'
    stages.push({
      label: 'PDF feature scan',
      status: pdfStatus,
      detail: 'Searched raw bytes for /JavaScript, /OpenAction, /Launch, embedded files (first 4 MiB).',
    })
  }

  const textCap = Math.min(bytes.length, TEXT_PROBE_MAX)
  const textProbe = bytes.slice(0, textCap)
  const utf8 = new TextDecoder('utf-8', { fatal: false }).decode(textProbe)
  const badCharRatio = (utf8.match(/\uFFFD/g) || []).length / Math.max(1, utf8.length)

  if (badCharRatio < 0.02 && utf8.length > 40 && ['utf8_text_or_data', 'html_markup', 'xml_markup'].includes(formatLabel)) {
    const s0 = score
    analyzeTextContent(utf8.slice(0, TEXT_PROBE_MAX), findings, addScore)
    const delta = score - s0
    stages.push({
      label: 'Text & script heuristics',
      status: delta >= 28 ? 'alert' : delta > 0 ? 'warning' : 'ok',
      detail: 'Decoded UTF-8 slice scanned for script tags, eval, shells, IP-URLs, and obfuscation patterns.',
    })
  } else if (formatLabel === 'binary_unknown' && bytes.length > 200 && badCharRatio < 0.015) {
    const sample = utf8.slice(0, Math.min(utf8.length, 200_000))
    if (sample.length > 200) {
      const s0 = score
      analyzeTextContent(sample, findings, addScore)
      const delta = score - s0
      stages.push({
        label: 'Text & script heuristics (binary probe)',
        status: delta >= 28 ? 'alert' : delta > 0 ? 'warning' : 'ok',
        detail: 'Low-null printable slice inside unknown binary — checked for embedded commands or URLs.',
      })
    }
  }

  const printableRun = latin1Slice(bytes.slice(0, STRING_EXTRACT_MAX), STRING_EXTRACT_MAX)
  const longB64 = /[A-Za-z0-9+/]{120,}={0,2}/.test(printableRun)
  if (longB64 && findings.every((f) => f.title !== 'Base64 decode (atob)')) {
    findings.push({
      severity: 'low',
      category: 'content',
      title: 'Long Base64-like run',
      detail: 'Binary may contain a large base64 blob — could be benign asset or encoded payload.',
    })
    addScore(8)
  }

  score = Math.min(100, Math.max(0, score))

  let verdict: FileScanReport['verdict'] = 'clean'
  if (score >= 72) verdict = 'malicious'
  else if (score >= 34) verdict = 'suspicious'

  const recommendations: string[] = []
  if (verdict === 'malicious' || verdict === 'suspicious') {
    recommendations.push('Do not open or execute this file until a trusted desktop antivirus / EDR clears it.')
    recommendations.push('If it arrived by email or chat, report through your provider and keep a copy of the hash for authorities if needed.')
  }
  if (formatLabel === 'pdf_document') recommendations.push('Open PDFs in a viewer with JavaScript disabled unless you trust the sender.')
  if (formatLabel === 'pe_portable_executable' || formatLabel === 'elf_binary')
    recommendations.push('Verify publisher signature (Authenticode / package signing) before running.')
  if (reputationHit) recommendations.push('This demo match is synthetic — replace DEMO_REPUTATION_HASHES with real threat intel in production.')
  recommendations.push('For full-disk and kernel-level coverage, use a dedicated security product outside the browser.')

  return {
    verdict,
    score,
    sha256,
    reputationHit,
    fileName: file.name,
    sizeBytes: file.size,
    detectedFormat: formatLabel,
    extension: ext || '—',
    mimeHint,
    extensionMismatch,
    entropyBits,
    findings,
    stages,
    recommendations,
  }
}
