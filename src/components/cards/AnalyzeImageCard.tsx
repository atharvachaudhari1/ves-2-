import { useEffect, useMemo, useState } from 'react'
import { postAnalyzeImage } from '../../lib/api'
import { addActivity } from '../../lib/activity'
import type { AlertItem, ImageReport } from '../../types/sw3'

function downloadJson(name: string, obj: unknown) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

export function AnalyzeImageCard({ onAlert }: { onAlert?: (a: AlertItem) => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [result, setResult] = useState<ImageReport | null>(null)
  const [error, setError] = useState<string | null>(null)

  const riskTone = useMemo(() => {
    const r = result?.risk
    if (!r) return 'neutral'
    if (r === 'danger') return 'bad'
    if (r === 'warning') return 'warn'
    return 'good'
  }, [result?.risk])

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null)
      return
    }
    if (file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file)
      setPreviewUrl(url)
      return () => URL.revokeObjectURL(url)
    }
    setPreviewUrl(null)
  }, [file])

  const canAnalyze = Boolean(file) && status !== 'loading'

  async function analyze() {
    if (!file) return
    setStatus('loading')
    setError(null)
    try {
      const data = await postAnalyzeImage(file)
      setResult(data)
      setStatus('done')
      addActivity({
        type: 'analyze',
        title: `Image analysis: ${data.risk.toUpperCase()} (${Math.round(data.riskScore)}%)`,
        detail: data.summary,
        tone: data.risk === 'danger' ? 'bad' : data.risk === 'warning' ? 'warn' : 'good',
        meta: {
          kind: 'image',
          risk: data.risk,
          riskScore: data.riskScore,
          filename: file.name,
        },
      })
      if (data?.risk === 'danger') {
        onAlert?.({
          id: `img_${Date.now()}_${Math.random().toString(16).slice(2)}`,
          kind: 'image',
          risk: data.risk,
          riskScore: data.riskScore,
          summary: data.summary,
          createdAt: Date.now(),
        })
      }
    } catch (e) {
      setStatus('error')
      setError(e instanceof Error ? e.message : 'Unknown error')
    }
  }

  function clear() {
    setFile(null)
    setResult(null)
    setStatus('idle')
    setError(null)
  }

  return (
    <div className="aa-card aa-card--side aa-analyze aa-analyze-image">
      <div className="aa-card-head">
        <div>
          <div className="aa-card-tag aa-card-tag--good">Multimodal AI</div>
          <div className="aa-side-title">Analyze image</div>
        </div>
        {result ? (
          <div className={`aa-risk-pill aa-risk-pill--${riskTone}`}>
            {result.risk.toUpperCase()} · {Math.round(result.riskScore)}%
          </div>
        ) : (
          <div className="aa-risk-pill aa-risk-pill--neutral">READY</div>
        )}
      </div>

      <div className="aa-analyze-sub">Upload a screenshot/photo/PDF of a suspicious chat, notice, QR, or payment request.</div>

      <div className="aa-file">
        <input
          className="aa-file-input"
          type="file"
          accept="image/*,application/pdf"
          onChange={(e) => {
            const f = e.target.files?.[0] || null
            setFile(f)
            setResult(null)
            setStatus('idle')
            setError(null)
          }}
        />
        <div className="aa-file-meta">
          {file ? (
            <>
              <div className="aa-file-name">{file.name}</div>
              <div className="aa-file-sub">
                {file.type || 'unknown type'} · {(file.size / 1024 / 1024).toFixed(2)} MB
              </div>
            </>
          ) : (
            <>
              <div className="aa-file-name">Choose a file</div>
              <div className="aa-file-sub">PNG/JPG/WEBP/GIF/PDF (max ~6MB)</div>
            </>
          )}
        </div>
      </div>

      {previewUrl ? (
        <div className="aa-img-preview">
          <img src={previewUrl} alt="Uploaded preview" />
        </div>
      ) : file && file.type === 'application/pdf' ? (
        <div className="aa-pdf-preview" aria-label="PDF uploaded">
          PDF uploaded (preview not shown)
        </div>
      ) : null}

      <div className="aa-analyze-actions">
        <button className="aa-pill-btn" type="button" onClick={analyze} disabled={!canAnalyze}>
          {status === 'loading' ? 'Analyzing…' : 'Analyze'}
        </button>
        <button className="aa-pill-btn aa-pill-btn--ghost" type="button" onClick={clear} disabled={status === 'loading'}>
          Clear
        </button>
        <button
          className="aa-pill-btn aa-pill-btn--ghost"
          type="button"
          onClick={() => (result ? downloadJson(`sw3-image-report-${Date.now()}.json`, result) : null)}
          disabled={!result || status === 'loading'}
        >
          Download report
        </button>
      </div>

      {error ? <div className="aa-error">{error}</div> : null}

      {result ? (
        <div className="aa-result">
          <div className="aa-result-summary">{result.summary}</div>

          {Array.isArray(result.findings) && result.findings.length ? (
            <div className="aa-result-row">
              <div className="aa-result-label">Findings</div>
              <div className="aa-result-list">
                {result.findings.slice(0, 6).map((f) => (
                  <div key={f.label} className="aa-signal">
                    <span className="aa-signal-ico" aria-hidden>
                      🧾
                    </span>
                    <div className="aa-signal-body">
                      <div className="aa-signal-title">{f.label}</div>
                      <div className="aa-signal-detail">{f.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {Array.isArray(result.recommendedActions) && result.recommendedActions.length ? (
            <div className="aa-result-row">
              <div className="aa-result-label">Next steps</div>
              <div className="aa-chips">
                {result.recommendedActions.slice(0, 6).map((a) => (
                  <span key={a} className="aa-chip">
                    {a}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

