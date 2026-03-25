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
  geminiEnabled?: boolean
  model?: string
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

