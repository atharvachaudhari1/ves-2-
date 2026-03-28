export type PrivacySeverity = 'good' | 'warn' | 'bad'

export type PrivacyFinding = {
  id: string
  title: string
  detail: string
  severity: PrivacySeverity
  recommendation?: string
}

export type PrivacyReport = {
  score: number
  findings: PrivacyFinding[]
  checkedAt: number
  origin: string
  userAgent: string
}

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n))
}

async function queryPermission(name: PermissionName): Promise<string> {
  try {
    const r = await navigator.permissions.query({ name })
    return r.state
  } catch {
    return 'unsupported'
  }
}

async function idbDatabaseNames(): Promise<string[]> {
  try {
    const d = indexedDB.databases
    if (typeof d === 'function') {
      const list = await d.call(indexedDB)
      return (list || []).map((x) => x.name || '(unnamed)')
    }
  } catch {
    // ignore
  }
  return []
}

export async function runPrivacyAudit(): Promise<PrivacyReport> {
  const findings: PrivacyFinding[] = []
  let score = 100

  const add = (f: Omit<PrivacyFinding, 'id'> & { id?: string }) => {
    const id = f.id || `pf_${findings.length}`
    findings.push({
      id,
      title: f.title,
      detail: f.detail,
      severity: f.severity,
      recommendation: f.recommendation,
    })
    if (f.severity === 'bad') score -= 18
    else if (f.severity === 'warn') score -= 8
  }

  if (window.isSecureContext) {
    add({
      id: 'secure_context',
      title: 'Secure context',
      detail: 'This page runs in a secure context (HTTPS or localhost). Traffic can use modern privacy APIs safely.',
      severity: 'good',
    })
  } else {
    add({
      id: 'insecure_context',
      title: 'Insecure context',
      detail: 'Not a secure context. Some protections are weaker and data may be sent in cleartext.',
      severity: 'bad',
      recommendation: 'Use HTTPS in production.',
    })
  }

  const proto = window.location.protocol
  if (proto === 'http:' && !/^localhost$|^127\.0\.0\.1$/i.test(window.location.hostname)) {
    add({
      id: 'http_remote',
      title: 'HTTP on non-local host',
      detail: `Serving over ${proto}//${window.location.host} — credentials and content are not encrypted against the network.`,
      severity: 'bad',
      recommendation: 'Deploy behind TLS (HTTPS).',
    })
  }

  let lsCount = 0
  const sw3Keys: string[] = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k) {
        lsCount++
        if (k.startsWith('sw3_')) sw3Keys.push(k)
      }
    }
  } catch {
    add({
      id: 'ls_blocked',
      title: 'localStorage unavailable',
      detail: 'Storage may be blocked (private mode or policy). App preferences may not persist.',
      severity: 'warn',
    })
  }

  if (lsCount > 0) {
    add({
      id: 'local_storage',
      title: `Browser localStorage (${lsCount} keys)`,
      detail:
        sw3Keys.length > 0
          ? `This app uses ${sw3Keys.length} VerifEye key(s): ${sw3Keys.join(', ')}.`
          : `Found ${lsCount} key(s). Review what extensions or other origins store.`,
      severity: lsCount > 40 ? 'warn' : 'good',
      recommendation: lsCount > 40 ? 'Clear unused site data periodically.' : undefined,
    })
  }

  let ssCount = 0
  try {
    ssCount = sessionStorage.length
  } catch {
    // ignore
  }
  if (ssCount > 0) {
    add({
      id: 'session_storage',
      title: `sessionStorage (${ssCount} keys)`,
      detail: 'Session-scoped data exists in this tab until it closes.',
      severity: 'good',
    })
  }

  add({
    id: 'cookies',
    title: `Document cookies (${navigator.cookieEnabled ? 'enabled' : 'disabled'})`,
    detail: navigator.cookieEnabled
      ? 'First-party cookies may be used by this origin. Third-party cookies depend on browser settings.'
      : 'Cookies disabled — some sites may break.',
    severity: 'good',
  })

  const permPairs: Array<[string, PermissionName]> = [
    ['Notifications', 'notifications' as PermissionName],
    ['Geolocation', 'geolocation' as PermissionName],
    ['Camera', 'camera' as PermissionName],
    ['Microphone', 'microphone' as PermissionName],
    ['Clipboard read', 'clipboard-read' as PermissionName],
  ]

  for (const [label, name] of permPairs) {
    const state = await queryPermission(name)
    if (state === 'unsupported') continue
    add({
      id: `perm_${label.replace(/\s+/g, '_')}`,
      title: `${label} permission`,
      detail: `Status: ${state}.`,
      severity: state === 'granted' ? 'warn' : 'good',
      recommendation:
        state === 'granted'
          ? 'Revoke site permissions you do not need (browser site settings).'
          : undefined,
    })
  }

  const gpc = Boolean((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl)
  if (gpc) {
    add({
      id: 'gpc',
      title: 'Global Privacy Control',
      detail: 'Browser signals GPC — sites that honor it should limit data sale/sharing.',
      severity: 'good',
    })
  }

  const dbNames = await idbDatabaseNames()
  if (dbNames.length > 0) {
    add({
      id: 'indexeddb',
      title: `IndexedDB (${dbNames.length} database(s) visible)`,
      detail: dbNames.slice(0, 6).join(', ') + (dbNames.length > 6 ? '…' : ''),
      severity: dbNames.length > 8 ? 'warn' : 'good',
    })
  }

  add({
    id: 'fingerprint',
    title: 'Fingerprinting surface',
    detail: `Language: ${navigator.language}. Timezone offset: ${new Date().getTimezoneOffset()} min. These are common passive signals; use privacy-focused browsers or resist-fingerprinting modes to reduce uniqueness.`,
    severity: 'warn',
    recommendation: 'Avoid granting unnecessary permissions; use strict tracker blocking where possible.',
  })

  const ua = navigator.userAgent || ''
  const shortUa = ua.length > 120 ? `${ua.slice(0, 120)}…` : ua
  add({
    id: 'user_agent',
    title: 'User-Agent string',
    detail: shortUa || '(empty)',
    severity: 'warn',
    recommendation: 'Modern browsers are reducing UA detail; keep the browser updated.',
  })

  score = clamp(Math.round(score), 0, 100)

  return {
    score,
    findings,
    checkedAt: Date.now(),
    origin: window.location.origin,
    userAgent: ua,
  }
}
