export type UrlCheck = {
  score: number
  risk: 'safe' | 'warning' | 'danger'
  reasons: string[]
  normalizedUrl?: string
}

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n))
}

function riskFromScore(score: number): UrlCheck['risk'] {
  if (score >= 70) return 'danger'
  if (score >= 36) return 'warning'
  return 'safe'
}

export function checkUrl(raw: string): UrlCheck {
  const input = String(raw || '').trim()
  if (!input) return { score: 0, risk: 'safe', reasons: ['Empty input'] }

  let u: URL | null = null
  try {
    u = new URL(input.includes('://') ? input : `https://${input}`)
  } catch {
    return { score: 55, risk: 'warning', reasons: ['Not a valid URL (format looks suspicious)'] }
  }

  const host = u.hostname || ''
  const href = u.href
  const reasons: string[] = []
  let score = 0

  if (host.startsWith('xn--') || href.includes('xn--')) {
    score += 18
    reasons.push('Punycode/IDN domain (possible look‑alike)')
  }

  if (/@/.test(href)) {
    score += 15
    reasons.push('Contains "@" (often used to confuse the real domain)')
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    score += 22
    reasons.push('Direct IP address host (common in phishing)')
  }

  if (u.protocol !== 'https:') {
    score += 10
    reasons.push('Not HTTPS')
  }

  const suspiciousWords = /(login|verify|kyc|bank|reward|free|gift|otp|update|secure|wallet|upi|refund)/i
  if (suspiciousWords.test(href)) {
    score += 14
    reasons.push('Contains common phishing keywords')
  }

  const shortener = /(bit\.ly|tinyurl\.com|t\.co|cutt\.ly|rebrand\.ly)/i
  if (shortener.test(host)) {
    score += 20
    reasons.push('URL shortener (hides destination)')
  }

  if (host.split('.').length >= 4) {
    score += 10
    reasons.push('Many subdomains (can be deceptive)')
  }

  if (href.length >= 120) {
    score += 10
    reasons.push('Very long URL')
  }

  const tld = host.split('.').slice(-1)[0] || ''
  if (/(top|xyz|loan|zip|mov|gq|tk|ml|cf)/i.test(tld)) {
    score += 12
    reasons.push(`Uncommon TLD ".${tld}" (higher abuse rate)`)
  }

  score = clamp(score, 0, 95)
  return { score, risk: riskFromScore(score), reasons: reasons.length ? reasons : ['No obvious red flags'], normalizedUrl: u.href }
}

export async function sha256Hex(buf: ArrayBuffer): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', buf)
  const bytes = new Uint8Array(hash)
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

