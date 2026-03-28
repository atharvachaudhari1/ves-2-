import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  type FraudReportTemplate,
  FRAUD_REPORT_TEMPLATES,
  buildReportDocument,
  buildReportLatex,
  getTemplateById,
} from '../lib/fraudReportTemplates'
import { buildReportPdfBlob } from '../lib/reportPdfClient'
import { addActivity } from '../lib/activity'
import './ReportPage.css'

function emptyValuesFor(template: FraudReportTemplate): Record<string, string> {
  const o: Record<string, string> = {}
  for (const f of template.fields) o[f.key] = ''
  return o
}

export function ReportPage() {
  const [templateId, setTemplateId] = useState<string>(FRAUD_REPORT_TEMPLATES[0].id)
  const [values, setValues] = useState<Record<string, string>>(() => emptyValuesFor(FRAUD_REPORT_TEMPLATES[0]))
  const [reporterName, setReporterName] = useState('')
  const [cityState, setCityState] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [generatedPlain, setGeneratedPlain] = useState('')
  const [generatedLatex, setGeneratedLatex] = useState('')
  const [previewMode, setPreviewMode] = useState<'latex' | 'plain'>('latex')
  const [copyState, setCopyState] = useState<'idle' | 'ok' | 'err'>('idle')
  const [formError, setFormError] = useState('')
  const [pdfBusy, setPdfBusy] = useState(false)
  const [pdfNote, setPdfNote] = useState('')

  const template = useMemo(() => getTemplateById(templateId) ?? FRAUD_REPORT_TEMPLATES[0], [templateId])

  const reportMeta = useMemo(
    () => ({
      reporterName: reporterName.trim() || undefined,
      cityState: cityState.trim() || undefined,
      contactEmail: contactEmail.trim() || undefined,
    }),
    [reporterName, cityState, contactEmail],
  )

  useEffect(() => {
    setValues(emptyValuesFor(template))
    setGeneratedPlain('')
    setGeneratedLatex('')
    setFormError('')
    setPdfNote('')
  }, [template])

  const updateField = useCallback((key: string, v: string) => {
    setValues((prev) => ({ ...prev, [key]: v }))
  }, [])

  function generate() {
    const missing = template.fields.filter((f) => f.required && !(values[f.key] ?? '').trim())
    if (missing.length) {
      setFormError(`Please fill: ${missing.map((m) => m.label).join(', ')}`)
      return
    }
    setFormError('')
    setPdfNote('')
    setGeneratedPlain(buildReportDocument(template, values, reportMeta))
    setGeneratedLatex(buildReportLatex(template, values, reportMeta))
    addActivity({ type: 'protection', title: 'Fraud report draft generated', tone: 'neutral' })
  }

  async function copyReport() {
    const text = previewMode === 'latex' ? generatedLatex : generatedPlain
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      setCopyState('ok')
      window.setTimeout(() => setCopyState('idle'), 2000)
    } catch {
      setCopyState('err')
      window.setTimeout(() => setCopyState('idle'), 2500)
    }
  }

  function downloadPlainText() {
    if (!generatedPlain) return
    const blob = new Blob([generatedPlain], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    const stamp = new Date().toISOString().slice(0, 10)
    a.href = url
    a.download = `shieldwatch-incident-report-${template.id}-${stamp}.txt`
    a.click()
    URL.revokeObjectURL(url)
    addActivity({ type: 'protection', title: 'Plain-text report downloaded', tone: 'good' })
  }

  function downloadLatexSource() {
    if (!generatedLatex) return
    const blob = new Blob([generatedLatex], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    const stamp = new Date().toISOString().slice(0, 10)
    a.href = url
    a.download = `shieldwatch-incident-report-${template.id}-${stamp}.tex`
    a.click()
    URL.revokeObjectURL(url)
    addActivity({ type: 'protection', title: 'LaTeX source downloaded', tone: 'good' })
  }

  async function downloadPdf() {
    if (!generatedLatex) return
    setPdfBusy(true)
    setPdfNote('')
    const stamp = new Date().toISOString().slice(0, 10)
    const filename = `shieldwatch-report-${template.id}-${stamp}.pdf`
    try {
      const r = await fetch('/api/report/compile-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ latex: generatedLatex }),
      })
      if (r.ok) {
        const blob = await r.blob()
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = filename
        a.click()
        URL.revokeObjectURL(url)
        addActivity({ type: 'protection', title: 'PDF downloaded (LaTeX / pdflatex)', tone: 'good' })
        setPdfNote('PDF built from your LaTeX source on the server (pdflatex).')
        setPdfBusy(false)
        return
      }
    } catch {
      /* use fallback */
    }
    const blob = buildReportPdfBlob(template, values, reportMeta)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
    addActivity({ type: 'protection', title: 'PDF downloaded (browser export)', tone: 'neutral' })
    setPdfNote('pdflatex not available — PDF generated in the browser with the same report content.')
    setPdfBusy(false)
  }

  return (
    <section className="aa-page rp">
      <div className="rp-intro aa-card aa-card--side">
        <div className="aa-card-head">
          <div>
            <div className="aa-card-tag">Report</div>
            <div className="aa-side-title">Incident report builder</div>
          </div>
        </div>
        <p className="aa-analyze-sub">
          Choose a fraud type and complete the fields. The app builds a{' '}
          <strong>LaTeX</strong> document you can download as <strong>.tex</strong> and compile to PDF (e.g. Overleaf), or
          download <strong>PDF</strong> directly—via <code>pdflatex</code> on the server when installed, otherwise a
          matching browser-generated PDF. Plain text is still available. Helplines for the category stay visible in the
          sidebar.
        </p>
      </div>

      <div className="rp-layout">
        <div className="rp-main">
          <div className="aa-card aa-card--side">
            <div className="aa-card-head">
              <div>
                <div className="aa-card-tag aa-card-tag--good">1 · Type</div>
                <div className="aa-side-title">What kind of incident?</div>
              </div>
            </div>
            <div className="rp-type-grid" role="radiogroup" aria-label="Fraud category">
              {FRAUD_REPORT_TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={templateId === t.id}
                  className={`rp-type-btn ${templateId === t.id ? 'rp-type-btn--on' : ''}`}
                  onClick={() => setTemplateId(t.id)}
                >
                  <span className="rp-type-label">{t.label}</span>
                  <span className="rp-type-sum">{t.summary}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="aa-card aa-card--side">
            <div className="aa-card-head">
              <div>
                <div className="aa-card-tag">2 · About you</div>
                <div className="aa-side-title">Optional — for your copy only</div>
              </div>
            </div>
            <div className="rp-two-col">
              <label className="rp-label">
                Name or alias
                <input className="aa-input" value={reporterName} onChange={(e) => setReporterName(e.target.value)} placeholder="Optional" />
              </label>
              <label className="rp-label">
                City / state
                <input className="aa-input" value={cityState} onChange={(e) => setCityState(e.target.value)} placeholder="Optional" />
              </label>
              <label className="rp-label rp-label--full">
                Email (optional)
                <input
                  className="aa-input"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="For your records only"
                  autoComplete="email"
                />
              </label>
            </div>
          </div>

          <div className="aa-card aa-card--side">
            <div className="aa-card-head">
              <div>
                <div className="aa-card-tag">3 · Details</div>
                <div className="aa-side-title">{template.label}</div>
              </div>
            </div>
            {template.fields.map((f) => (
              <label key={f.key} className="rp-label">
                {f.label}
                {f.required ? <span className="rp-req"> *</span> : null}
                {f.type === 'textarea' ? (
                  <textarea
                    className="aa-textarea"
                    rows={f.rows ?? 4}
                    value={values[f.key] ?? ''}
                    onChange={(e) => updateField(f.key, e.target.value)}
                    placeholder={f.placeholder}
                    required={f.required}
                  />
                ) : (
                  <input
                    className="aa-input"
                    type={f.type}
                    value={values[f.key] ?? ''}
                    onChange={(e) => updateField(f.key, e.target.value)}
                    placeholder={f.placeholder}
                    required={f.required}
                  />
                )}
              </label>
            ))}
          </div>

          <div className="aa-card aa-card--side">
            <div className="aa-card-head">
              <div>
                <div className="aa-card-tag aa-card-tag--good">4 · Output</div>
                <div className="aa-side-title">Generate &amp; export</div>
              </div>
            </div>
            {formError ? <div className="aa-note" style={{ borderColor: 'var(--bad)', background: 'var(--bad-soft)' }}>{formError}</div> : null}
            <div className="aa-analyze-actions">
              <button className="aa-pill-btn" type="button" onClick={generate}>
                Generate report
              </button>
              <button
                className="aa-pill-btn aa-pill-btn--ghost"
                type="button"
                onClick={() => {
                  setGeneratedPlain('')
                  setGeneratedLatex('')
                  setPdfNote('')
                }}
                disabled={!generatedLatex && !generatedPlain}
              >
                Clear preview
              </button>
            </div>
            {generatedLatex || generatedPlain ? (
              <>
                <div className="rp-preview-tabs" role="tablist" aria-label="Preview format">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={previewMode === 'latex'}
                    className={`rp-tab ${previewMode === 'latex' ? 'rp-tab--on' : ''}`}
                    onClick={() => setPreviewMode('latex')}
                  >
                    LaTeX source
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={previewMode === 'plain'}
                    className={`rp-tab ${previewMode === 'plain' ? 'rp-tab--on' : ''}`}
                    onClick={() => setPreviewMode('plain')}
                  >
                    Plain text
                  </button>
                </div>
                <textarea
                  className="aa-textarea rp-preview"
                  readOnly
                  value={previewMode === 'latex' ? generatedLatex : generatedPlain}
                  rows={previewMode === 'latex' ? 18 : 14}
                  aria-label={previewMode === 'latex' ? 'Generated LaTeX' : 'Generated plain text'}
                  spellCheck={false}
                />
                {pdfNote ? <p className="aa-analyze-sub">{pdfNote}</p> : null}
                <div className="aa-analyze-actions rp-export-row">
                  <button className="aa-pill-btn" type="button" onClick={copyReport}>
                    {copyState === 'ok' ? 'Copied' : copyState === 'err' ? 'Copy failed' : 'Copy preview'}
                  </button>
                  <button className="aa-pill-btn aa-pill-btn--ghost" type="button" onClick={downloadLatexSource}>
                    Download .tex
                  </button>
                  <button className="aa-pill-btn aa-pill-btn--ghost" type="button" onClick={downloadPlainText}>
                    Download .txt
                  </button>
                  <button className="aa-pill-btn" type="button" onClick={downloadPdf} disabled={pdfBusy}>
                    {pdfBusy ? 'PDF…' : 'Download PDF'}
                  </button>
                </div>
              </>
            ) : (
              <p className="aa-empty">Generate to preview LaTeX and plain text, then export.</p>
            )}
          </div>
        </div>

        <aside className="rp-aside aa-card aa-card--side" aria-label="Helplines for this category">
          <div className="aa-card-head">
            <div>
              <div className="aa-card-tag">Helplines</div>
              <div className="aa-side-title">For this fraud type</div>
            </div>
          </div>
          <p className="aa-analyze-sub">Official-style contacts (India). Tap to call or open links.</p>
          <ul className="rp-helplist">
            {template.helplines.map((h, i) => (
              <li key={i} className="rp-help-item">
                <div className="rp-help-title">{h.title}</div>
                {h.detail ? <div className="rp-help-detail">{h.detail}</div> : null}
                <div className="rp-help-actions">
                  {h.tel ? (
                    <a className="rp-tel" href={`tel:${h.tel.replace(/\s/g, '')}`}>
                      {h.tel}
                    </a>
                  ) : null}
                  {h.href ? (
                    <a className="rp-link" href={h.href} target="_blank" rel="noopener noreferrer">
                      {h.linkLabel ?? 'Open'}
                    </a>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          <div className="aa-note">
            This stays on your device until you choose to share it. Always confirm numbers on government websites.
          </div>
        </aside>
      </div>
    </section>
  )
}
