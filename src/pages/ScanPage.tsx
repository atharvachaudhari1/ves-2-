import { useMemo, useState } from 'react'
import { addActivity } from '../lib/activity'
import { analyzeFileForScan, type FileScanReport } from '../lib/fileScanEngine'
import { runBrowserSurfaceScan } from '../lib/surfaceScanEngine'
import { sha256Hex } from '../lib/securityHeuristics'

type ScanStatus = 'idle' | 'running' | 'done'

type FileBundle = { mode: 'file'; data: FileScanReport }
type QuickBundle = { mode: 'quick'; data: ReturnType<typeof runBrowserSurfaceScan> }
type ScanBundleFixed = QuickBundle | FileBundle

type QItem = {
  id: string
  name: string
  sha256?: string
  reason: string
  at: number
}

const QUARANTINE_KEY = 'sw3_quarantine'

function readQ(): QItem[] {
  try {
    const raw = localStorage.getItem(QUARANTINE_KEY)
    if (!raw) return []
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? (arr as QItem[]) : []
  } catch {
    return []
  }
}

function writeQ(items: QItem[]) {
  localStorage.setItem(QUARANTINE_KEY, JSON.stringify(items))
}

function severityLabel(s: FileScanReport['findings'][0]['severity']): string {
  return s.toUpperCase()
}

function findingTone(s: FileScanReport['findings'][0]['severity']): 'good' | 'warn' | 'bad' | 'neutral' {
  if (s === 'critical' || s === 'high') return 'bad'
  if (s === 'medium') return 'warn'
  return 'neutral'
}

export function ScanPage() {
  const [status, setStatus] = useState<ScanStatus>('idle')
  const [progress, setProgress] = useState(0)
  const [file, setFile] = useState<File | null>(null)
  const [bundle, setBundle] = useState<ScanBundleFixed | null>(null)
  const [copiedHash, setCopiedHash] = useState(false)

  const verdictTone = useMemo(() => {
    const v = bundle?.data.verdict
    if (!v) return 'neutral'
    if (v === 'malicious') return 'bad'
    if (v === 'suspicious') return 'warn'
    return 'good'
  }, [bundle])

  async function startQuickScan() {
    if (status === 'running') return
    setStatus('running')
    setProgress(0)
    setBundle(null)
    addActivity({ type: 'scan', title: 'Surface audit started', tone: 'neutral' })

    setProgress(25)
    await new Promise((r) => window.setTimeout(r, 60))
    const data = runBrowserSurfaceScan()
    setProgress(100)
    setBundle({ mode: 'quick', data })
    setStatus('done')
    addActivity({
      type: 'scan',
      title: `Surface audit: ${data.verdict.toUpperCase()}`,
      detail: `Score ${Math.round(data.score)}`,
      tone: data.verdict === 'clean' ? 'good' : data.verdict === 'suspicious' ? 'warn' : 'bad',
    })
  }

  async function scanFile() {
    if (!file) return
    setStatus('running')
    setProgress(0)
    setBundle(null)
    addActivity({ type: 'scan', title: 'Deep file scan started', detail: file.name, tone: 'neutral' })

    setProgress(15)
    const buf = await file.arrayBuffer()
    setProgress(55)
    const hex = await sha256Hex(buf)
    setProgress(85)
    const data = analyzeFileForScan(file, buf, hex)
    setProgress(100)
    setBundle({ mode: 'file', data })
    setStatus('done')
    addActivity({
      type: 'scan',
      title: `File scan: ${data.verdict.toUpperCase()}`,
      detail: `${file.name} · ${data.detectedFormat}`,
      tone: data.verdict === 'clean' ? 'good' : data.verdict === 'suspicious' ? 'warn' : 'bad',
    })
  }

  function quarantine() {
    if (!file || bundle?.mode !== 'file') return
    const r = bundle.data
    const q: QItem = {
      id: `q_${Date.now()}_${Math.random().toString(16).slice(2)}`,
      name: file.name,
      sha256: r.sha256,
      reason: `${r.verdict.toUpperCase()} · score ${Math.round(r.score)} · ${r.detectedFormat}`,
      at: Date.now(),
    }
    const next = [q, ...readQ()].slice(0, 50)
    writeQ(next)
    addActivity({ type: 'quarantine', title: 'Item quarantined (demo)', detail: file.name, tone: 'bad' })
  }

  async function copyHash(h: string) {
    try {
      await navigator.clipboard.writeText(h)
      setCopiedHash(true)
      window.setTimeout(() => setCopiedHash(false), 2000)
    } catch {
      /* ignore */
    }
  }

  return (
    <section className="aa-page">
      <div className="aa-page-grid">
        <div className="aa-card aa-card--side">
          <div className="aa-card-head">
            <div>
              <div className="aa-card-tag aa-card-tag--good">Scan</div>
              <div className="aa-side-title">Browser surface audit</div>
            </div>
          </div>

          <div className="aa-analyze-sub">
            Runs <strong>real checks</strong> you can verify: secure context, automation flags, storage footprint, and
            cookie size. It does <strong>not</strong> scan your whole disk — that needs native AV.
          </div>

          <div className="aa-analyze-actions">
            <button className="aa-pill-btn" type="button" onClick={startQuickScan} disabled={status === 'running'}>
              {status === 'running' ? 'Auditing…' : 'Run surface audit'}
            </button>
            <button
              className="aa-pill-btn aa-pill-btn--ghost"
              type="button"
              onClick={() => {
                setStatus('idle')
                setProgress(0)
                setBundle(null)
                setFile(null)
              }}
              disabled={status === 'running'}
            >
              Reset
            </button>
          </div>

          {status !== 'idle' ? (
            <div className="aa-progress">
              <div className="aa-progress-bar">
                <div className="aa-progress-fill" style={{ width: `${progress}%` }} />
              </div>
              <div className="aa-progress-sub">{progress}%</div>
            </div>
          ) : null}

          {bundle?.mode === 'quick' ? (
            <div className="aa-result aa-scan-deep">
              <div className={`aa-risk-pill aa-risk-pill--${verdictTone}`}>
                {bundle.data.verdict.toUpperCase()} · risk index {Math.round(bundle.data.score)}
              </div>
              <div className="aa-result-row">
                <div className="aa-result-label">Audit stages</div>
                <div className="aa-scan-stage-list">
                  {bundle.data.stages.map((st) => (
                    <div key={st.id} className={`aa-scan-stage aa-scan-stage--${st.status}`}>
                      <div className="aa-scan-stage-h">{st.label}</div>
                      <div className="aa-scan-stage-d">{st.detail}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="aa-result-row">
                <div className="aa-result-label">Recommendations</div>
                <div className="aa-result-list">
                  {bundle.data.recommendations.map((n) => (
                    <div key={n} className="aa-signal">
                      <span className="aa-signal-ico" aria-hidden>
                        →
                      </span>
                      <div className="aa-signal-body">
                        <div className="aa-signal-title">{n}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <div className="aa-card aa-card--side">
          <div className="aa-card-head">
            <div>
              <div className="aa-card-tag">File scan</div>
              <div className="aa-side-title">Deep file analysis</div>
            </div>
          </div>

          <div className="aa-analyze-sub">
            <strong>SHA-256</strong>, <strong>format fingerprint</strong> (PE / ELF / PDF / ZIP / HTML),{' '}
            <strong>PDF feature scan</strong>, <strong>entropy</strong> on executables,{' '}
            <strong>text &amp; script heuristics</strong>, filename spoofing patterns, and a demo reputation list.
          </div>

          <div className="aa-file">
            <input
              className="aa-file-input"
              type="file"
              onChange={(e) => {
                const f = e.target.files?.[0] || null
                setFile(f)
                setBundle(null)
                setStatus('idle')
                setProgress(0)
              }}
            />
            <div className="aa-file-meta">
              {file ? (
                <>
                  <div className="aa-file-name">{file.name}</div>
                  <div className="aa-file-sub">{(file.size / 1024 / 1024).toFixed(2)} MB</div>
                </>
              ) : (
                <>
                  <div className="aa-file-name">Choose a file</div>
                  <div className="aa-file-sub">Analysis runs locally in your browser</div>
                </>
              )}
            </div>
          </div>

          <div className="aa-analyze-actions">
            <button className="aa-pill-btn" type="button" onClick={scanFile} disabled={!file || status === 'running'}>
              {status === 'running' ? 'Analyzing…' : 'Analyze file'}
            </button>
            <button className="aa-pill-btn aa-pill-btn--ghost" type="button" onClick={quarantine} disabled={!file || bundle?.mode !== 'file'}>
              Quarantine (demo)
            </button>
          </div>

          {status !== 'idle' && file ? (
            <div className="aa-progress">
              <div className="aa-progress-bar">
                <div className="aa-progress-fill" style={{ width: `${progress}%` }} />
              </div>
              <div className="aa-progress-sub">
                {progress}% · hashing, format sniff, content probes
              </div>
            </div>
          ) : null}

          {bundle?.mode === 'file' ? (
            <div className="aa-result aa-scan-deep">
              <div className={`aa-risk-pill aa-risk-pill--${verdictTone}`}>
                {bundle.data.verdict.toUpperCase()} · risk score {Math.round(bundle.data.score)}
              </div>

              <div className="aa-kv" style={{ marginTop: 12 }}>
                <div className="aa-kv-row">
                  <div className="aa-kv-key">Format (probe)</div>
                  <div className="aa-kv-val">{bundle.data.detectedFormat.replace(/_/g, ' ')}</div>
                </div>
                <div className="aa-kv-row">
                  <div className="aa-kv-key">Extension</div>
                  <div className="aa-kv-val">{bundle.data.extension}</div>
                </div>
                <div className="aa-kv-row">
                  <div className="aa-kv-key">MIME hint</div>
                  <div className="aa-kv-val">{bundle.data.mimeHint}</div>
                </div>
                {bundle.data.extensionMismatch ? (
                  <div className="aa-kv-row">
                    <div className="aa-kv-key">Mismatch</div>
                    <div className="aa-kv-val" style={{ color: 'var(--bad)' }}>
                      Extension does not match detected container
                    </div>
                  </div>
                ) : null}
                {bundle.data.entropyBits != null ? (
                  <div className="aa-kv-row">
                    <div className="aa-kv-key">Entropy (64 KiB)</div>
                    <div className="aa-kv-val">{bundle.data.entropyBits.toFixed(2)} bits/symbol</div>
                  </div>
                ) : null}
                <div className="aa-kv-row">
                  <div className="aa-kv-key">Reputation</div>
                  <div className="aa-kv-val">{bundle.data.reputationHit ? 'Demo blocklist HIT' : 'No demo blocklist hit'}</div>
                </div>
              </div>

              <div className="aa-result-row">
                <div className="aa-result-label">Pipeline stages</div>
                <div className="aa-scan-stage-list">
                  {bundle.data.stages.map((st, i) => (
                    <div key={`${st.label}-${i}`} className={`aa-scan-stage aa-scan-stage--file-${st.status}`}>
                      <div className="aa-scan-stage-h">{st.label}</div>
                      <div className="aa-scan-stage-d">{st.detail}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="aa-result-row">
                <div className="aa-result-label">Findings ({bundle.data.findings.length})</div>
                <div className="aa-finding-list">
                  {bundle.data.findings.length === 0 ? (
                    <div className="aa-note">No rule hits beyond baseline — low does not mean guaranteed safe.</div>
                  ) : (
                    bundle.data.findings.map((f, i) => (
                      <div key={`${f.title}-${i}`} className={`aa-finding aa-finding--${findingTone(f.severity)}`}>
                        <div className="aa-finding-meta">
                          <span className="aa-finding-sev">{severityLabel(f.severity)}</span>
                          <span className="aa-finding-cat">{f.category}</span>
                        </div>
                        <div className="aa-finding-title">{f.title}</div>
                        <div className="aa-finding-detail">{f.detail}</div>
                        {f.evidence ? (
                          <div className="aa-finding-evidence">
                            <span className="aa-finding-ev-label">Evidence</span> {f.evidence}
                          </div>
                        ) : null}
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="aa-result-row">
                <div className="aa-result-label">SHA-256</div>
                <div className="aa-hash-row">
                  <code className="aa-hash-full">{bundle.data.sha256}</code>
                  <button className="aa-ghost-btn" type="button" onClick={() => copyHash(bundle.data.sha256)}>
                    {copiedHash ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <div className="aa-result-row">
                <div className="aa-result-label">Recommendations</div>
                <div className="aa-result-list">
                  {bundle.data.recommendations.map((n) => (
                    <div key={n} className="aa-signal">
                      <span className="aa-signal-ico" aria-hidden>
                        →
                      </span>
                      <div className="aa-signal-body">
                        <div className="aa-signal-title">{n}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}
