import { jsPDF } from 'jspdf'
import type { FraudReportTemplate } from './fraudReportTemplates'

function writeWrapped(
  doc: jsPDF,
  text: string,
  x: number,
  yStart: number,
  maxW: number,
  lineHeightPt: number,
  pageH: number,
  margin: number,
): number {
  let y = yStart
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  const lines = doc.splitTextToSize(text, maxW)
  for (const line of lines) {
    if (y > pageH - margin) {
      doc.addPage()
      y = margin
    }
    doc.text(line, x, y)
    y += lineHeightPt
  }
  return y
}

/** PDF export in the browser when LaTeX / pdflatex is not available. Mirrors report sections. */
export function buildReportPdfBlob(
  template: FraudReportTemplate,
  values: Record<string, string>,
  meta: { reporterName?: string; cityState?: string; contactEmail?: string },
): Blob {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const margin = 48
  const maxW = pageW - margin * 2
  const lh = 13

  let y = margin

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text('Incident Report', margin, y)
  y += 22

  doc.setFontSize(11)
  doc.setFont('helvetica', 'normal')
  doc.text(`ShieldWatch — self-prepared summary`, margin, y)
  y += 16

  doc.setFontSize(9)
  doc.setTextColor(60, 60, 60)
  doc.text(`Generated: ${new Date().toLocaleString()}`, margin, y)
  doc.setTextColor(0, 0, 0)
  y += 22

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text('Category', margin, y)
  y += 16
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  y = writeWrapped(doc, template.label, margin, y, maxW, lh, pageH, margin) + 8

  if (meta.reporterName || meta.cityState || meta.contactEmail) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    if (y > pageH - margin - 40) {
      doc.addPage()
      y = margin
    }
    doc.text('Reporter (optional)', margin, y)
    y += 16
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    if (meta.reporterName) y = writeWrapped(doc, `Name / alias: ${meta.reporterName}`, margin, y, maxW, lh, pageH, margin)
    if (meta.cityState) y = writeWrapped(doc, `City / state: ${meta.cityState}`, margin, y, maxW, lh, pageH, margin)
    if (meta.contactEmail) y = writeWrapped(doc, `Contact email: ${meta.contactEmail}`, margin, y, maxW, lh, pageH, margin)
    y += 8
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  if (y > pageH - margin - 40) {
    doc.addPage()
    y = margin
  }
  doc.text('Incident details', margin, y)
  y += 16
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)

  let any = false
  for (const f of template.fields) {
    const v = (values[f.key] ?? '').trim()
    if (!v) continue
    any = true
    doc.setFont('helvetica', 'bold')
    if (y > pageH - margin - 24) {
      doc.addPage()
      y = margin
    }
    doc.text(`${f.label}`, margin, y)
    y += lh
    doc.setFont('helvetica', 'normal')
    y = writeWrapped(doc, v, margin, y, maxW, lh, pageH, margin) + 8
  }
  if (!any) {
    y = writeWrapped(doc, '(No fields filled.)', margin, y, maxW, lh, pageH, margin) + 8
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  if (y > pageH - margin - 40) {
    doc.addPage()
    y = margin
  }
  doc.text('Suggested official contacts (India)', margin, y)
  y += 16
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)

  for (const h of template.helplines) {
    const parts: string[] = [h.title]
    if (h.tel) parts.push(`Tel: ${h.tel}`)
    if (h.href) parts.push(`${h.linkLabel ?? h.href}: ${h.href}`)
    if (h.detail) parts.push(`(${h.detail})`)
    y = writeWrapped(doc, `• ${parts.join(' — ')}`, margin, y, maxW, lh, pageH, margin) + 4
  }

  y += 8
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  if (y > pageH - margin - 50) {
    doc.addPage()
    y = margin
  }
  doc.text('Disclaimer', margin, y)
  y += 16
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  y = writeWrapped(
    doc,
    'This file was generated on your device. ShieldWatch does not submit it to police or agencies. Verify all numbers on official government sites. In emergencies in India, use 112 or 100.',
    margin,
    y,
    maxW,
    lh,
    pageH,
    margin,
  )

  return doc.output('blob')
}
