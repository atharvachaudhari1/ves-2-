import { useMemo, useState } from 'react'
import { ThreatAlert } from './ThreatAlert'
import { useScamDetect } from '../hooks/useScamDetect'

type AnalyzeResult = {
  score?: number
  label?: string
  category?: string
  flags?: string[]
  warning?: string
}

type BatchResult = {
  threat_level?: string
  scam_count?: number
  total?: number
}

export function ScamScanner({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState('')
  const [mode, setMode] = useState<'single' | 'batch'>('single')
  const [localResult, setLocalResult] = useState<AnalyzeResult | null>(null)
  const [batchResult, setBatchResult] = useState<BatchResult | null>(null)
  const { scanMessage, scanBatch, loading, error, isApiOnline } = useScamDetect()

  const lines = useMemo(
    () =>
      text
        .split('\n')
        .map((x) => x.trim())
        .filter(Boolean)
        .slice(0, 20),
    [text],
  )

  async function onScanMessage() {
    const data = await scanMessage(text)
    setBatchResult(null)
    setLocalResult(data)
  }

  async function onScanConversation() {
    const data = await scanBatch(lines)
    setLocalResult(null)
    setBatchResult(data)
  }

  return (
    <div className="aa-scam-modal-backdrop" onClick={onClose}>
      <div className="aa-scam-modal" onClick={(e) => e.stopPropagation()}>
        <div className="aa-card-head">
          <div>
            <div className="aa-card-tag aa-card-tag--good">Scam detector</div>
            <div className="aa-side-title">Scan suspicious text</div>
          </div>
          <button type="button" className="aa-ghost-btn" onClick={onClose}>
            Close
          </button>
        </div>

        {!isApiOnline ? <div className="aa-offline-chip">Scan offline</div> : null}

        <div className="aa-scan-mode">
          <button type="button" className={`aa-pill-btn ${mode === 'single' ? '' : 'aa-pill-btn--ghost'}`} onClick={() => setMode('single')}>
            Scan Message
          </button>
          <button
            type="button"
            className={`aa-pill-btn ${mode === 'batch' ? '' : 'aa-pill-btn--ghost'}`}
            onClick={() => setMode('batch')}
          >
            Scan Conversation
          </button>
        </div>

        <textarea
          className="aa-textarea"
          rows={7}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={mode === 'single' ? 'Paste one message...' : 'Paste conversation (one message per line)...'}
        />

        <div className="aa-analyze-actions">
          {mode === 'single' ? (
            <button className="aa-pill-btn" type="button" onClick={onScanMessage} disabled={loading || !text.trim()}>
              {loading ? 'Scanning...' : 'Scan Message'}
            </button>
          ) : (
            <button className="aa-pill-btn" type="button" onClick={onScanConversation} disabled={loading || lines.length === 0}>
              {loading ? 'Scanning...' : `Scan Conversation (${lines.length})`}
            </button>
          )}
        </div>

        {loading ? <div className="aa-spinner">Scanning...</div> : null}
        {error ? <div className="aa-error">{error}</div> : null}

        {localResult?.label === 'safe' ? <div className="aa-safe-chip">Safe</div> : null}
        <ThreatAlert result={localResult} onDismiss={() => setLocalResult(null)} />

        {batchResult ? (
          <div className="aa-result">
            <div className="aa-result-summary">
              Threat level: <strong>{String(batchResult.threat_level || 'none').toUpperCase()}</strong> | Scam messages:{' '}
              <strong>
                {batchResult.scam_count || 0}/{batchResult.total || 0}
              </strong>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}

