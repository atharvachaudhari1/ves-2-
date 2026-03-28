export type HelplineEntry = {
  title: string
  detail?: string
  tel?: string
  href?: string
  linkLabel?: string
}

export type ReportField = {
  key: string
  label: string
  type: 'text' | 'textarea' | 'date' | 'tel' | 'number' | 'email'
  placeholder?: string
  required?: boolean
  rows?: number
}

export type FraudReportTemplate = {
  id: string
  label: string
  summary: string
  helplines: HelplineEntry[]
  fields: ReportField[]
}

export const FRAUD_REPORT_TEMPLATES: FraudReportTemplate[] = [
  {
    id: 'digital_arrest',
    label: 'Digital arrest / authority impersonation',
    summary: 'Fake CBI, ED, police, or “cyber cell” calls demanding money or isolation.',
    helplines: [
      { title: 'National cybercrime helpline', detail: 'Online fraud & cybercrime', tel: '1930' },
      { title: 'Report online', href: 'https://www.cybercrime.gov.in/', linkLabel: 'cybercrime.gov.in' },
      { title: 'Police emergency (India)', detail: 'If you feel unsafe', tel: '112' },
      { title: 'Police (many areas)', tel: '100' },
    ],
    fields: [
      { key: 'when', label: 'When did it happen?', type: 'date', required: true },
      { key: 'agency_claimed', label: 'Who did they claim to be?', type: 'text', placeholder: 'e.g. CBI, ED, Cyber Cell, Police' },
      { key: 'channel', label: 'How did they contact you?', type: 'text', placeholder: 'WhatsApp, call, SMS, video…' },
      { key: 'demand', label: 'What did they demand?', type: 'textarea', rows: 4, placeholder: 'Money, UPI, screen share, “don’t tell family”…' },
      { key: 'numbers_urls', label: 'Phone numbers, UPI IDs, or links they gave', type: 'textarea', rows: 3 },
      { key: 'amount', label: 'Amount asked or paid (if any)', type: 'text', placeholder: '₹ or “none”' },
      { key: 'evidence', label: 'What evidence do you have?', type: 'textarea', rows: 3, placeholder: 'Screenshots, call logs, recordings note…' },
    ],
  },
  {
    id: 'upi_banking',
    label: 'UPI / banking / investment fraud',
    summary: 'Unauthorized transfers, fake investment apps, or cloned bank messages.',
    helplines: [
      { title: 'Cybercrime helpline', tel: '1930' },
      { title: 'Report portal', href: 'https://www.cybercrime.gov.in/', linkLabel: 'National Cyber Crime Reporting Portal' },
      { title: 'Your bank', detail: 'Call the number on your card / passbook (not from SMS links)' },
    ],
    fields: [
      { key: 'when', label: 'Date / time of incident', type: 'date', required: true },
      { key: 'bank_or_app', label: 'Bank or app involved', type: 'text', placeholder: 'Bank name or app name' },
      { key: 'transaction_id', label: 'UPI ref / transaction ID (if any)', type: 'text' },
      { key: 'amount', label: 'Amount lost or at risk', type: 'text', required: true },
      { key: 'what_happened', label: 'What happened?', type: 'textarea', rows: 5, required: true },
      { key: 'beneficiary', label: 'Beneficiary name / UPI / account if known', type: 'textarea', rows: 2 },
    ],
  },
  {
    id: 'phishing_otp',
    label: 'Phishing / fake login / OTP theft',
    summary: 'Fake websites, KYC links, or messages tricking you into OTP or passwords.',
    helplines: [
      { title: 'Cybercrime helpline', tel: '1930' },
      { title: 'Report', href: 'https://www.cybercrime.gov.in/', linkLabel: 'cybercrime.gov.in' },
    ],
    fields: [
      { key: 'when', label: 'When did you notice?', type: 'date', required: true },
      { key: 'urls', label: 'Suspicious URLs or app names', type: 'textarea', rows: 3 },
      { key: 'what_shared', label: 'What was shared (if any)?', type: 'textarea', rows: 3, placeholder: 'Do not put full OTP/passwords—say “OTP was entered” etc.' },
      { key: 'platform', label: 'Platform (email, SMS, social)', type: 'text' },
      { key: 'details', label: 'Step-by-step what occurred', type: 'textarea', rows: 4, required: true },
    ],
  },
  {
    id: 'marketplace',
    label: 'E-commerce / marketplace fraud',
    summary: 'Fake listings, prepaid scams, or switching payment off-platform.',
    helplines: [
      { title: 'Cybercrime helpline', tel: '1930' },
      { title: 'National Consumer Helpline', tel: '1800114000', detail: 'Toll-free — verify on consumeraffairs.nic.in' },
      { title: 'Report online', href: 'https://www.cybercrime.gov.in/', linkLabel: 'Cyber Crime Portal' },
    ],
    fields: [
      { key: 'when', label: 'Date of incident', type: 'date', required: true },
      { key: 'platform', label: 'Website or app', type: 'text', required: true },
      { key: 'seller', label: 'Seller / listing ID', type: 'text' },
      { key: 'amount', label: 'Amount paid', type: 'text' },
      { key: 'details', label: 'What went wrong?', type: 'textarea', rows: 4, required: true },
    ],
  },
  {
    id: 'cyber_harassment',
    label: 'Cyber harassment / stalking / intimate images',
    summary: 'Threats, doxxing, non-consensual images, or persistent unwanted contact online.',
    helplines: [
      { title: 'Women’s helpline', tel: '181' },
      { title: 'NCW', tel: '+917827170170', detail: 'National Commission for Women' },
      { title: 'NCW website', href: 'https://ncw.nic.in/', linkLabel: 'ncw.nic.in' },
      { title: 'Cybercrime', tel: '1930' },
      { title: 'Police emergency', tel: '112' },
    ],
    fields: [
      { key: 'when', label: 'When did it start / last incident?', type: 'date', required: true },
      { key: 'platform', label: 'Platform(s)', type: 'text', placeholder: 'Instagram, WhatsApp, email…' },
      { key: 'nature', label: 'Nature of harassment', type: 'textarea', rows: 4, required: true },
      { key: 'identifiers', label: 'Handles / numbers / emails (if safe to share)', type: 'textarea', rows: 3 },
      { key: 'evidence', label: 'Evidence available', type: 'textarea', rows: 2 },
    ],
  },
  {
    id: 'child_online',
    label: 'Child / teen — bullying, grooming, CSAM',
    summary: 'Harmful chats, bullying, or sexual exploitation online involving a minor.',
    helplines: [
      { title: 'Childline', tel: '1098', detail: '24×7 for children in distress' },
      { title: 'Childline India', href: 'https://childlineindia.org.in/', linkLabel: 'childlineindia.org.in' },
      { title: 'Cybercrime reporting', href: 'https://www.cybercrime.gov.in/', linkLabel: 'Cyber Crime Portal' },
      { title: 'Cyber helpline', tel: '1930' },
    ],
    fields: [
      { key: 'when', label: 'When did this occur?', type: 'date', required: true },
      { key: 'child_age_band', label: 'Child’s age range (e.g. 12–14)', type: 'text' },
      { key: 'platform', label: 'App / game / school context', type: 'text' },
      { key: 'summary', label: 'What happened?', type: 'textarea', rows: 5, required: true },
      { key: 'adult_involved', label: 'Unknown adult contact? (yes/no + brief)', type: 'textarea', rows: 2 },
    ],
  },
  {
    id: 'job_loan',
    label: 'Job / loan / fake recruitment scam',
    summary: 'Fees for jobs, fake offer letters, or instant loan apps with abuse or fraud.',
    helplines: [
      { title: 'Cybercrime helpline', tel: '1930' },
      { title: 'Report', href: 'https://www.cybercrime.gov.in/', linkLabel: 'cybercrime.gov.in' },
    ],
    fields: [
      { key: 'when', label: 'Date', type: 'date', required: true },
      { key: 'company_claimed', label: 'Company or “recruiter” name', type: 'text' },
      { key: 'fee_requested', label: 'Money or fee requested', type: 'text' },
      { key: 'details', label: 'Full description', type: 'textarea', rows: 5, required: true },
    ],
  },
  {
    id: 'other',
    label: 'Other online fraud / scam',
    summary: 'Use this when the situation does not match the categories above.',
    helplines: [
      { title: 'Cybercrime helpline', tel: '1930' },
      { title: 'Police emergency', tel: '112' },
      { title: 'Report online', href: 'https://www.cybercrime.gov.in/', linkLabel: 'National Cyber Crime Reporting Portal' },
      { title: 'Mental health (distress)', tel: '9152987821', detail: 'KIRAN — 24×7' },
    ],
    fields: [
      { key: 'when', label: 'Approximate date', type: 'date', required: true },
      { key: 'title_short', label: 'Short title for your case', type: 'text', placeholder: 'One line' },
      { key: 'details', label: 'Describe what happened', type: 'textarea', rows: 6, required: true },
      { key: 'loss', label: 'Financial loss (if any)', type: 'text' },
    ],
  },
]

export function getTemplateById(id: string): FraudReportTemplate | undefined {
  return FRAUD_REPORT_TEMPLATES.find((t) => t.id === id)
}

/** Normalize user text for safer pdfLaTeX (ASCII-friendlier where needed). */
export function normalizeForLatex(s: string): string {
  return String(s)
    .replace(/\r\n/g, '\n')
    .replace(/₹/g, 'Rs. ')
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2019/g, "'")
    .replace(/\u2026/g, '...')
}

export function escapeLatex(s: string): string {
  const n = normalizeForLatex(s)
  return n
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/[&%$#_{}]/g, (c) => {
      const m: Record<string, string> = {
        '&': '\\&',
        '%': '\\%',
        $: '\\$',
        '#': '\\#',
        _: '\\_',
        '{': '\\{',
        '}': '\\}',
      }
      return m[c] ?? c
    })
    .replace(/\^/g, '\\textasciicircum{}')
    .replace(/~/g, '\\textasciitilde{}')
}

export function latexMultiline(s: string): string {
  const lines = normalizeForLatex(s).split('\n')
  return lines.map(escapeLatex).join('\\\\\n')
}

function escapeHrefUrl(u: string): string {
  return u.replace(/%/g, '\\%').replace(/#/g, '\\#')
}

export function buildReportLatex(
  template: FraudReportTemplate,
  values: Record<string, string>,
  meta: { reporterName?: string; cityState?: string; contactEmail?: string },
): string {
  const now = new Date()
  const generatedAt = escapeLatex(now.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }))

  const blocks: string[] = []
  blocks.push('\\documentclass[11pt,a4paper]{article}')
  blocks.push('\\usepackage[utf8]{inputenc}')
  blocks.push('\\usepackage[T1]{fontenc}')
  blocks.push('\\usepackage{lmodern}')
  blocks.push('\\usepackage[a4paper,margin=2.2cm]{geometry}')
  blocks.push('\\usepackage[hidelinks]{hyperref}')
  blocks.push('\\usepackage{parskip}')
  blocks.push('\\setlength{\\parskip}{0.45em}')
  blocks.push('\\begin{document}')
  blocks.push('\\begin{center}')
  blocks.push('{\\Large\\bfseries Incident Report}\\\\[0.4em]')
  blocks.push('{\\large ShieldWatch --- Self-prepared summary}\\\\[0.35em]')
  blocks.push(`\\footnotesize Generated: ${generatedAt}`)
  blocks.push('\\end{center}')
  blocks.push('\\section*{Category}')
  blocks.push(escapeLatex(template.label))

  if (meta.reporterName || meta.cityState || meta.contactEmail) {
    blocks.push('\\section*{Reporter (optional)}')
    if (meta.reporterName) blocks.push(`\\textbf{Name / alias:} ${escapeLatex(meta.reporterName)}\\\\`)
    if (meta.cityState) blocks.push(`\\textbf{City / state:} ${escapeLatex(meta.cityState)}\\\\`)
    if (meta.contactEmail) blocks.push(`\\textbf{Contact email:} ${escapeLatex(meta.contactEmail)}\\\\`)
  }

  blocks.push('\\section*{Incident details}')
  let hasDetail = false
  for (const f of template.fields) {
    const v = (values[f.key] ?? '').trim()
    if (!v) continue
    hasDetail = true
    blocks.push(`\\noindent\\textbf{${escapeLatex(f.label)}:}\\\\`)
    blocks.push(`${latexMultiline(v)}`)
    blocks.push('\\vspace{0.65em}')
  }
  if (!hasDetail) blocks.push('\\textit{(No fields filled.)}')

  blocks.push('\\section*{Suggested official contacts (India)}')
  blocks.push('\\begin{itemize}')
  for (const h of template.helplines) {
    const segs: string[] = [`\\textbf{${escapeLatex(h.title)}}`]
    if (h.tel) segs.push(`Tel.: \\texttt{${escapeLatex(h.tel)}}`)
    if (h.href) {
      const label = escapeLatex(h.linkLabel ?? h.href)
      segs.push(`\\href{${escapeHrefUrl(h.href)}}{${label}}`)
    }
    if (h.detail) segs.push(escapeLatex(h.detail))
    blocks.push(`\\item ${segs.join(' --- ')}`)
  }
  blocks.push('\\end{itemize}')

  blocks.push('\\section*{Disclaimer}')
  blocks.push(
    'This document was generated on your device for your records. ShieldWatch does not submit it to police or agencies. ',
  )
  blocks.push(
    'Verify all numbers on official government websites before calling. In emergencies in India, use \\textbf{112} or \\textbf{100}.',
  )

  blocks.push('\\end{document}')
  return blocks.join('\n')
}

export function buildReportDocument(
  template: FraudReportTemplate,
  values: Record<string, string>,
  meta: { reporterName?: string; cityState?: string; contactEmail?: string },
): string {
  const lines: string[] = []
  const now = new Date()
  lines.push('══════════════════════════════════════════════════════════════')
  lines.push('  INCIDENT REPORT (self-prepared summary — ShieldWatch)')
  lines.push('══════════════════════════════════════════════════════════════')
  lines.push('')
  lines.push(`Generated: ${now.toLocaleString()}`)
  lines.push(`Category: ${template.label}`)
  lines.push('')
  if (meta.reporterName || meta.cityState || meta.contactEmail) {
    lines.push('--- Reporter (optional) ---')
    if (meta.reporterName) lines.push(`Name / alias: ${meta.reporterName}`)
    if (meta.cityState) lines.push(`City / state: ${meta.cityState}`)
    if (meta.contactEmail) lines.push(`Contact email: ${meta.contactEmail}`)
    lines.push('')
  }
  lines.push('--- Incident details ---')
  for (const f of template.fields) {
    const v = (values[f.key] ?? '').trim()
    if (!v) continue
    lines.push(`${f.label}: ${v.replace(/\r\n/g, '\n  ')}`)
  }
  lines.push('')
  lines.push('--- Suggested official contacts (India) ---')
  for (const h of template.helplines) {
    const parts: string[] = [h.title]
    if (h.tel) parts.push(`Tel: ${h.tel}`)
    if (h.href) parts.push(`${h.linkLabel ?? h.href}: ${h.href}`)
    if (h.detail) parts.push(`(${h.detail})`)
    lines.push(`• ${parts.join(' — ')}`)
  }
  lines.push('')
  lines.push('--- Disclaimer ---')
  lines.push(
    'This file was generated on your device for your records. ShieldWatch does not submit it to police or agencies.',
  )
  lines.push('Verify all numbers on official government sites before calling. In emergencies, use 112/100.')
  lines.push('')
  lines.push('══════════════════════════════════════════════════════════════')
  return lines.join('\n')
}
