import type { AnalyzeResult, Health, ImageReport } from '../types/sw3'

export async function postAnalyzeText(text: string): Promise<AnalyzeResult> {
  const resp = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  })
  const data = (await resp.json()) as AnalyzeResult | { error?: string }
  if (!resp.ok) throw new Error((data as any)?.error || `Request failed (${resp.status})`)
  return data as AnalyzeResult
}

export async function postAnalyzeImage(file: File): Promise<ImageReport> {
  const fd = new FormData()
  fd.set('file', file, file.name)
  const resp = await fetch('/api/analyze-image', { method: 'POST', body: fd })
  const data = (await resp.json()) as ImageReport | { error?: string }
  if (!resp.ok) throw new Error((data as any)?.error || `Request failed (${resp.status})`)
  return data as ImageReport
}

export async function getHealth(): Promise<Health> {
  const r = await fetch('/api/health')
  const data = (await r.json()) as Health
  if (!r.ok) throw new Error('Health check failed')
  return data
}

