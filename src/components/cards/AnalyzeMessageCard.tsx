import { useMemo, useState } from 'react'
import { postAnalyzeText } from '../../lib/api'
import { addActivity } from '../../lib/activity'
import type { AlertItem, AnalyzeResult } from '../../types/sw3'

export function AnalyzeMessageCard({ onAlert }: { onAlert?: (a: AlertItem) => void }) {
  const [text, setText] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [result, setResult] = useState<AnalyzeResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  const canAnalyze = text.trim().length > 0 && status !== 'loading'

  const riskTone = useMemo(() => {
    const r = result?.risk
    if (!r) return 'neutral'
    if (r === 'danger') return 'bad'
    if (r === 'warning') return 'warn'
    return 'good'
  }, [result?.risk])

  async function analyze() {
    const payload = text.trim()
    if (!payload) return
    setStatus('loading')
    setError(null)
    try {
      const data = await postAnalyzeText(payload)
      setResult(data)
      setStatus('done')
      addActivity({
        type: 'analyze',
        title: `Message analysis: ${data.risk.toUpperCase()} (${Math.round(data.riskScore)}%)`,
        detail: data.summary,
        tone: data.risk === 'danger' ? 'bad' : data.risk === 'warning' ? 'warn' : 'good',
        meta: {
          kind: 'message',
          risk: data.risk,
          riskScore: data.riskScore,
          flags: data.flags,
        },
      })
      if (data?.showAlert && data?.risk === 'danger') {
        onAlert?.({
          id: `msg_${Date.now()}_${Math.random().toString(16).slice(2)}`,
          kind: 'message',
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

  function loadPreset(preset: string) {
    setText(preset)
    setResult(null)
    setStatus('idle')
    setError(null)
  }

  return (
    <div className="aa-card aa-card--side aa-analyze">
      <div className="aa-card-head">
        <div>
          <div className="aa-card-tag aa-card-tag--good">Multilingual AI</div>
          <div className="aa-side-title">Analyze message</div>
        </div>
        {result ? (
          <div className={`aa-risk-pill aa-risk-pill--${riskTone}`}>
            {result.risk.toUpperCase()} · {Math.round(result.riskScore)}%
          </div>
        ) : (
          <div className="aa-risk-pill aa-risk-pill--neutral">READY</div>
        )}
      </div>

      <div className="aa-analyze-sub">
        Paste text in <strong>English</strong> or major Indian languages (Hindi, Tamil, Telugu, Bengali, Marathi, etc.).
      </div>

      <textarea
        className="aa-textarea"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Paste the suspicious message here…"
        rows={5}
      />

      <div className="aa-analyze-actions">
        <button className="aa-pill-btn" type="button" onClick={analyze} disabled={!canAnalyze}>
          {status === 'loading' ? 'Analyzing…' : 'Analyze'}
        </button>
        <button
          className="aa-pill-btn aa-pill-btn--ghost"
          type="button"
          onClick={() => {
            setText('')
            setResult(null)
            setStatus('idle')
            setError(null)
          }}
          disabled={status === 'loading'}
        >
          Clear
        </button>
      </div>

      <div className="aa-presets">
        <button
          type="button"
          className="aa-preset"
          onClick={() =>
            loadPreset('आपका आधार कार्ड money laundering केस में linked है। CBI warrant जारी है। तुरंत ₹50,000 UPI से भेजें। किसी को मत बताना।')
          }
        >
          Hindi digital-arrest
        </button>
        <button
          type="button"
          className="aa-preset"
          onClick={() =>
            loadPreset('This is CBI officer. Pay ₹50,000 within 30 minutes or you will be arrested. Do not tell your family.')
          }
        >
          English CBI coercion
        </button>
        <button type="button" className="aa-preset" onClick={() => loadPreset('உங்கள் எண்ணை TRAI தடை செய்யும். உடனே அழையுங்கள்.')}>
          Tamil TRAI scam
        </button>
      </div>

      {error ? <div className="aa-error">{error}</div> : null}

      {result ? (
        <div className="aa-result">
          <div className="aa-result-summary">{result.summary}</div>
          <div className="aa-result-row">
            <div className="aa-result-label">Signals</div>
            <div className="aa-result-list">
              {(result.signals || []).slice(0, 6).map((s) => (
                <div key={s.label} className="aa-signal">
                  <span className="aa-signal-ico" aria-hidden>
                    {s.icon || '⚠️'}
                  </span>
                  <div className="aa-signal-body">
                    <div className="aa-signal-title">{s.label}</div>
                    <div className="aa-signal-detail">{s.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

