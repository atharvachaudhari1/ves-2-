export function DonutChart({
  segments,
}: {
  segments: Array<{ label: string; value: number; color: string }>
}) {
  const radius = 44
  const cx = 56
  const cy = 56
  const circumference = 2 * Math.PI * radius
  let offset = 0

  return (
    <svg width="120" height="120" viewBox="0 0 112 112" className="aa-donut" aria-hidden>
      <circle cx={cx} cy={cy} r={radius} fill="none" stroke="rgba(15,23,42,0.06)" strokeWidth="14" />
      {segments.map((s) => {
        const dash = (s.value / 100) * circumference
        const dashArray = `${dash} ${circumference - dash}`
        const dashOffset = -offset
        offset += dash
        return (
          <circle
            key={s.label}
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke={s.color}
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray={dashArray}
            strokeDashoffset={dashOffset}
            transform={`rotate(-90 ${cx} ${cy})`}
          />
        )
      })}
      <circle cx={cx} cy={cy} r={radius - 19} fill="#ffffff" opacity="0.95" />
      <text x="56" y="58" textAnchor="middle" fontSize="20" fontWeight="800" fill="#0f172a">
        {Math.max(...segments.map((s) => s.value), 0)}
      </text>
      <text x="56" y="75" textAnchor="middle" fontSize="10" fontWeight="700" fill="#64748b">
        Top %
      </text>
    </svg>
  )
}

