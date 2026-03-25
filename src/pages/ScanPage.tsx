import { useEffect, useMemo, useRef, useState } from 'react'
import { addActivity } from '../lib/activity'
import { sha256Hex } from '../lib/securityHeuristics'

type ScanStatus = 'idle' | 'running' | 'done'

type ScanResult = {
  verdict: 'clean' | 'suspicious' | 'malicious'
  score: number
  notes: string[]
  sha256?: string
}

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

// Demo signature set (safe-to-ship; not real malware hashes)
const DEMO_BAD_HASHES = new Set<string>([
  // Random-looking fixed strings (not tied to real files)
  '0f1e2d3c4b5a69788796a5b4c3d2e1f00112233445566778899aabbccddeeff0',
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
])

export function ScanPage() {
  const [status, setStatus] = useState<ScanStatus>('idle')
  const [progress, setProgress] = useState(0)
  const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<ScanResult | null>(null)
  const timer = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timer.current) window.clearInterval(timer.current)
    }
  }, [])

  const verdictTone = useMemo(() => {
    const v = result?.verdict
    if (!v) return 'neutral'
    if (v === 'malicious') return 'bad'
    if (v === 'suspicious') return 'warn'
    return 'good'
  }, [result?.verdict])

  function startQuickScan() {
    if (status === 'running') return
    setStatus('running')
    setProgress(0)
    setResult(null)
    addActivity({ type: 'scan', title: 'Quick scan started', tone: 'neutral' })

    if (timer.current) window.clearInterval(timer.current)
    timer.current = window.setInterval(() => {
      setProgress((p) => {
        const next = Math.min(100, p + 8 + Math.round(Math.random() * 8))
        if (next >= 100) {
          if (timer.current) window.clearInterval(timer.current)
          timer.current = null
          setStatus('done')
          const out: ScanResult = {
            verdict: 'clean',
            score: 12,
            notes: ['No malicious indicators detected in demo scan.', 'For full device scanning, a native client is required.'],
          }
          setResult(out)
          addActivity({ type: 'scan', title: 'Quick scan completed', detail: 'No threats found (demo)', tone: 'good' })
        }
        return next
      })
    }, 240)
  }

  async function scanFile() {
    if (!file) return
    setStatus('running')
    setProgress(0)
    setResult(null)
    addActivity({ type: 'scan', title: 'File scan started', detail: file.name, tone: 'neutral' })

    // Simulated progress while hashing
    if (timer.current) window.clearInterval(timer.current)
    timer.current = window.setInterval(() => setProgress((p) => Math.min(96, p + 6)), 200)

    const buf = await file.arrayBuffer()
    const hex = await sha256Hex(buf)

    if (timer.current) window.clearInterval(timer.current)
    timer.current = null
    setProgress(100)
    setStatus('done')

    const hit = DEMO_BAD_HASHES.has(hex)
    const out: ScanResult = hit
      ? { verdict: 'malicious', score: 92, sha256: hex, notes: ['Matched demo signature list.', 'Recommended: quarantine & report.'] }
      : { verdict: 'clean', score: 10, sha256: hex, notes: ['No signature match in demo list.', 'Consider running a full scan in a native AV.'] }

    setResult(out)
    addActivity({
      type: 'scan',
      title: `File scan completed: ${out.verdict.toUpperCase()}`,
      detail: file.name,
      tone: out.verdict === 'clean' ? 'good' : out.verdict === 'suspicious' ? 'warn' : 'bad',
    })
  }

  function quarantine() {
    if (!file || !result) return
    const q: QItem = {
      id: `q_${Date.now()}_${Math.random().toString(16).slice(2)}`,
      name: file.name,
      sha256: result.sha256,
      reason: `Scan verdict: ${result.verdict.toUpperCase()} (${Math.round(result.score)}%)`,
      at: Date.now(),
    }
    const next = [q, ...readQ()].slice(0, 50)
    writeQ(next)
    addActivity({ type: 'quarantine', title: 'Item quarantined (demo)', detail: file.name, tone: 'bad' })
  }

  return (
    <section className="aa-page">
      <div className="aa-page-grid">
        <div className="aa-card aa-card--side">
          <div className="aa-card-head">
            <div>
              <div className="aa-card-tag aa-card-tag--good">Scan</div>
              <div className="aa-side-title">On-demand scans</div>
            </div>
          </div>

          <div className="aa-analyze-sub">Quick scan is simulated. File scan computes SHA-256 in-browser and checks a demo signature set.</div>

          <div className="aa-analyze-actions">
            <button className="aa-pill-btn" type="button" onClick={startQuickScan} disabled={status === 'running'}>
              {status === 'running' ? 'Scanning…' : 'Quick scan'}
            </button>
            <button
              className="aa-pill-btn aa-pill-btn--ghost"
              type="button"
              onClick={() => {
                setStatus('idle')
                setProgress(0)
                setResult(null)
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

          {result ? (
            <div className="aa-result">
              <div className={`aa-risk-pill aa-risk-pill--${verdictTone}`}>
                {result.verdict.toUpperCase()} · {Math.round(result.score)}%
              </div>
              <div className="aa-result-row">
                <div className="aa-result-label">Notes</div>
                <div className="aa-result-list">
                  {result.notes.map((n) => (
                    <div key={n} className="aa-signal">
                      <span className="aa-signal-ico" aria-hidden>
                        ✅
                      </span>
                      <div className="aa-signal-body">
                        <div className="aa-signal-title">{n}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              {result.sha256 ? (
                <div className="aa-kv" style={{ marginTop: 10 }}>
                  <div className="aa-kv-row">
                    <div className="aa-kv-key">SHA-256</div>
                    <div className="aa-kv-val">{result.sha256.slice(0, 16)}…</div>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="aa-card aa-card--side">
          <div className="aa-card-head">
            <div>
              <div className="aa-card-tag">File scan</div>
              <div className="aa-side-title">Scan a file</div>
            </div>
          </div>

          <div className="aa-file">
            <input
              className="aa-file-input"
              type="file"
              onChange={(e) => {
                const f = e.target.files?.[0] || null
                setFile(f)
                setResult(null)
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
                  <div className="aa-file-sub">We only compute a hash in your browser</div>
                </>
              )}
            </div>
          </div>

          <div className="aa-analyze-actions">
            <button className="aa-pill-btn" type="button" onClick={scanFile} disabled={!file || status === 'running'}>
              {status === 'running' ? 'Scanning…' : 'Scan file'}
            </button>
            <button className="aa-pill-btn aa-pill-btn--ghost" type="button" onClick={quarantine} disabled={!file || !result}>
              Quarantine (demo)
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

