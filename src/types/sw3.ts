export type Risk = 'safe' | 'warning' | 'danger'

export type AnalyzeResult = {
  risk: Risk
  riskScore: number
  summary: string
  flags: string[]
  signals: Array<{ icon?: string; label: string; detail: string }>
  showAlert: boolean
}

export type ImageReport = {
  risk: Risk
  riskScore: number
  summary: string
  flags: string[]
  findings?: Array<{ label: string; detail: string }>
  recommendedActions?: string[]
  extractedIndicators?: {
    agencies?: string[]
    phoneNumbers?: string[]
    urls?: string[]
    upis?: string[]
    amounts?: string[]
  }
}

export type Health = {
  ok: boolean
  messagesApiOnly?: boolean
  geminiEnabled?: boolean
  geminiKeyCount?: number
  model?: string
}

/** 3-layer pipeline: rules → Hugging Face → fallback (`POST /api/check-scam` or `/check-scam`). */
export type CheckScamResult = {
  label: string
  scam_score: number
  /** Flat summary (often joined explanations). */
  reason: string
  /** Bullet list for “why” UI (server always sends for current API). */
  reasons?: string[]
  scam_type: string
  source: 'Rule Engine' | 'Hugging Face' | 'Fallback AI'
  confidence?: number
}

export type AlertKind = 'message' | 'image'

export type AlertItem = {
  id: string
  kind: AlertKind
  risk: Risk
  riskScore: number
  summary: string
  createdAt: number
}

