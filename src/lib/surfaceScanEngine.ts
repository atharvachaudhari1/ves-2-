/**
 * Lightweight, honest browser "surface" audit — no fake AV claims.
 */

export type SurfaceStage = {
  id: string
  label: string
  status: 'pass' | 'warn' | 'info'
  detail: string
}

export type SurfaceScanResult = {
  verdict: 'clean' | 'suspicious' | 'malicious'
  score: number
  stages: SurfaceStage[]
  recommendations: string[]
}

export function runBrowserSurfaceScan(): SurfaceScanResult {
  const stages: SurfaceStage[] = []
  let risk = 0

  const secure = typeof window !== 'undefined' && window.isSecureContext
  stages.push({
    id: 'secure-context',
    label: 'Secure context (HTTPS / localhost)',
    status: secure ? 'pass' : 'warn',
    detail: secure
      ? 'Page is running in a secure context — Web Crypto and modern restrictions apply as expected.'
      : 'Not a secure context — some APIs are restricted and traffic may be observable on the network.',
  })
  if (!secure) risk += 22

  const webdriver = typeof navigator !== 'undefined' && Boolean((navigator as { webdriver?: boolean }).webdriver)
  stages.push({
    id: 'automation',
    label: 'Automation / WebDriver',
    status: webdriver ? 'warn' : 'pass',
    detail: webdriver
      ? 'navigator.webdriver is true — this session may be controlled by automation (common in tests or bots).'
      : 'No WebDriver flag on navigator (does not rule out other automation).',
  })
  if (webdriver) risk += 18

  let storageKb = 0
  let sw3Keys = 0
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (!k) continue
      if (k.startsWith('sw3_')) sw3Keys++
      storageKb += (k.length + String(localStorage.getItem(k) ?? '').length) / 1024
    }
  } catch {
    /* private mode */
  }
  stages.push({
    id: 'local-storage',
    label: 'Local persistence (ShieldWatch keys)',
    status: sw3Keys > 120 ? 'warn' : 'info',
    detail: `About ${sw3Keys} keys prefixed sw3_ (~${storageKb.toFixed(1)} KiB estimated). Large volumes can indicate heavy demo history — clear in browser settings if needed.`,
  })
  if (sw3Keys > 120) risk += 8

  const cookieLen = typeof document !== 'undefined' ? document.cookie.length : 0
  stages.push({
    id: 'cookies',
    label: 'Document cookie size',
    status: cookieLen > 6000 ? 'warn' : 'pass',
    detail:
      cookieLen > 6000
        ? `Cookie string is large (${cookieLen} chars) — review third-party trackers if unexpected.`
        : `Cookie header footprint is moderate (${cookieLen} chars).`,
  })
  if (cookieLen > 6000) risk += 10

  const lang = typeof navigator !== 'undefined' ? navigator.language || 'unknown' : 'unknown'
  const platform = typeof navigator !== 'undefined' ? navigator.platform || 'unknown' : 'unknown'
  stages.push({
    id: 'fingerprint-leak',
    label: 'Fingerprint surface (non-secret)',
    status: 'info',
    detail: `Language ${lang}, platform ${platform}. These values are not secrets but contribute to browser fingerprinting.`,
  })

  stages.push({
    id: 'native-scan',
    label: 'Full device scan availability',
    status: 'info',
    detail:
      'A web page cannot read arbitrary files, USB, or kernel memory. Real device scanning requires a native security client.',
  })

  risk = Math.min(100, risk)
  let verdict: SurfaceScanResult['verdict'] = 'clean'
  if (risk >= 55) verdict = 'suspicious'
  if (risk >= 80) verdict = 'malicious'

  const recommendations: string[] = [
    'Keep the OS and browser updated; enable phishing and download protection in browser settings.',
    'Use a dedicated antivirus on desktop/laptop for executable and archive scanning.',
  ]
  if (!secure) recommendations.unshift('Prefer HTTPS for this app when deployed outside localhost.')
  if (webdriver) recommendations.push('If you are not running automated tests, investigate why webdriver is exposed.')

  return { verdict, score: risk, stages, recommendations }
}
