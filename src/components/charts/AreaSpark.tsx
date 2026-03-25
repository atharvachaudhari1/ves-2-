export function AreaSpark({
  values,
  strokeColor,
  topColor,
  bottomColor,
}: {
  values: number[]
  strokeColor: string
  topColor: string
  bottomColor: string
}) {
  const w = 340
  const h = 120
  const pad = 10
  const max = Math.max(...values, 1)
  const scaleX = (i: number) => pad + (i * (w - pad * 2)) / Math.max(1, values.length - 1)
  const scaleY = (v: number) => pad + (1 - v / max) * (h - pad * 2)

  const line = values.map((v, i) => `${i === 0 ? 'M' : 'L'} ${scaleX(i)} ${scaleY(v)}`).join(' ')
  const area = `${line} L ${scaleX(values.length - 1)} ${h - pad} L ${scaleX(0)} ${h - pad} Z`

  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="120" aria-hidden>
      <defs>
        <linearGradient id="aaSparkFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={topColor} stopOpacity="0.35" />
          <stop offset="100%" stopColor={bottomColor} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#aaSparkFill)" />
      <path d={line} fill="none" stroke={strokeColor} strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

