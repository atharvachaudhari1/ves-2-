import { useMemo, useState } from 'react'
import { mapCheckScamToAnalyzeResult, postAnalyzeText, postCheckScamMessage } from '../../lib/api'
import { addActivity } from '../../lib/activity'
import type { AlertItem, AnalyzeResult, CheckScamResult } from '../../types/sw3'
import { useScamDetect } from '../../hooks/useScamDetect'
import { ThreatAlert } from '../ThreatAlert'

export function AnalyzeMessageCard({ onAlert }: { onAlert?: (a: AlertItem) => void }) {
  const [text, setText] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [result, setResult] = useState<AnalyzeResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [checkScam, setCheckScam] = useState<CheckScamResult | null>(null)
  const [sendBlockedResult, setSendBlockedResult] = useState<any | null>(null)
  const [pendingSend, setPendingSend] = useState(false)
  const [sentNotice, setSentNotice] = useState<string | null>(null)
  const { scanMessage, isApiOnline } = useScamDetect()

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
    setCheckScam(null)
    try {
      let data: AnalyzeResult
      try {
        const cs = await postCheckScamMessage(payload)
        setCheckScam(cs)
        data = mapCheckScamToAnalyzeResult(cs)
      } catch {
        setCheckScam(null)
        data = await postAnalyzeText(payload)
      }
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

  async function sendWithScan() {
    const payload = text.trim()
    if (!payload) return
    setPendingSend(true)
    setError(null)
    const data = await scanMessage(payload)
    if (!data) {
      setPendingSend(false)
      return
    }
    if (data.label === 'scam') {
      setSendBlockedResult(data)
      setSentNotice(null)
      addActivity({
        type: 'block',
        title: `Send blocked: ${String(data.category || 'scam').replace('_', ' ')}`,
        detail: data.warning || 'Potential scam detected before sending',
        tone: 'bad',
      })
      setPendingSend(false)
      return
    }
    addActivity({
      type: 'protection',
      title: 'Message passed pre-send scan',
      detail: 'No scam indicators detected. Message allowed.',
      tone: 'good',
    })
    setSendBlockedResult(null)
    setSentNotice('Message sent after safety scan.')
    setPendingSend(false)
  }

  function sendAnyway() {
    addActivity({
      type: 'protection',
      title: 'User sent despite warning',
      detail: sendBlockedResult?.warning || 'User chose to proceed after scam warning.',
      tone: 'warn',
    })
    setSentNotice('Message sent (override).')
    setSendBlockedResult(null)
  }

  function loadPreset(preset: string) {
    setText(preset)
    setResult(null)
    setCheckScam(null)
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
        Paste text in <strong>English</strong> or major Indian languages (Hindi, Tamil, Telugu, Bengali, Marathi, etc.). Online AI
        runs on <strong>Analyze</strong> / <strong>Send (scan first)</strong> only — not while typing — to limit requests.
      </div>

      <textarea
        className="aa-textarea"
        value={text}
        onChange={(e) => {
          const next = e.target.value
          setText(next)
          setSentNotice(null)
        }}
        placeholder="Paste the suspicious message here…"
        rows={5}
      />

      <div className="aa-analyze-actions">
        <button className="aa-pill-btn" type="button" onClick={analyze} disabled={!canAnalyze}>
          {status === 'loading' ? 'Analyzing…' : 'Analyze'}
        </button>
        <button className="aa-pill-btn aa-pill-btn--ghost" type="button" onClick={sendWithScan} disabled={!canAnalyze || pendingSend}>
          {pendingSend ? 'Checking…' : 'Send (scan first)'}
        </button>
        <button
          className="aa-pill-btn aa-pill-btn--ghost"
          type="button"
          onClick={() => {
            setText('')
            setResult(null)
            setCheckScam(null)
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
      {!isApiOnline ? <div className="aa-offline-chip">Scan offline</div> : null}
      <ThreatAlert result={sendBlockedResult} onDismiss={() => setSendBlockedResult(null)} />
      {sendBlockedResult ? (
        <div className="aa-analyze-actions">
          <button className="aa-pill-btn aa-pill-btn--ghost" type="button" onClick={() => setSendBlockedResult(null)}>
            Cancel send
          </button>
          <button className="aa-pill-btn" type="button" onClick={sendAnyway}>
            Send anyway
          </button>
        </div>
      ) : null}
      {sentNotice ? <div className="aa-safe-chip">{sentNotice}</div> : null}

      {checkScam ? (
        <div className="aa-result aa-check-scam-demo">
          <div className="aa-result-row">
            <div className="aa-result-label">Classifier output</div>
            <div className="aa-check-scam-lines">
              <p className="aa-check-scam-line">
                🚨 <strong>{checkScam.label}</strong> · 📊 Score <strong>{Math.round(checkScam.scam_score)}%</strong>
              </p>
              <p className="aa-check-scam-line">
                📈 Confidence <strong>{Math.round(checkScam.confidence ?? checkScam.scam_score)}%</strong>
              </p>
              <p className="aa-check-scam-line">
                🔌 Source <strong>{checkScam.source}</strong>
              </p>
              {checkScam.scam_type ? (
                <p className="aa-check-scam-line">📎 Type: {checkScam.scam_type}</p>
              ) : null}
              <div className="aa-check-scam-explain">
                <h4 className="aa-check-scam-why">
                  {checkScam.label === 'Safe' ? 'What we checked' : 'Why this is a scam'}
                </h4>
                <ul className="aa-check-scam-reasons">
                  {(checkScam.reasons?.length ? checkScam.reasons : [checkScam.reason]).map((r, i) => (
                    <li key={`${i}-${String(r).slice(0, 32)}`}>{r}</li>
                  ))}
                </ul>
              </div>
              <div className="aa-check-scam-meta">
                <span className="aa-chip aa-chip--good">{checkScam.source}</span>
              </div>
            </div>
          </div>
        </div>
      ) : null}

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

