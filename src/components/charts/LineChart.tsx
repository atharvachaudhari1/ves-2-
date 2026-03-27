export function LineChart({
  pointsA,
  pointsB,
  labels,
}: {
  pointsA: number[]
  pointsB: number[]
  labels: string[]
}) {
  const w = 640
  const h = 220
  const padL = 24
  const padR = 18
  const padT = 14
  const padB = 30
  const max = Math.max(...pointsA, ...pointsB, 1)
  const scaleX = (i: number) => padL + (i * (w - padL - padR)) / Math.max(1, pointsA.length - 1)
  const scaleY = (v: number) => padT + (1 - v / max) * (h - padT - padB)

  const pathFrom = (arr: number[]) =>
    arr
      .map((v, i) => `${i === 0 ? 'M' : 'L'} ${scaleX(i).toFixed(2)} ${scaleY(v).toFixed(2)}`)
      .join(' ')

  return (
    <div className="aa-line-wrap" aria-hidden>
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="220">
        {[0.2, 0.4, 0.6, 0.8].map((t) => {
          const y = padT + (h - padT - padB) * t
          return <line key={t} x1={padL} x2={w - padR} y1={y} y2={y} stroke="rgba(0,0,0,0.12)" strokeWidth="1" />
        })}

        <path
          d={`${pathFrom(pointsA)} L ${scaleX(pointsA.length - 1)} ${h - padB} L ${scaleX(0)} ${h - padB} Z`}
          fill="rgba(74, 222, 128, 0.35)"
        />

        <path d={pathFrom(pointsA)} fill="none" stroke="#15803d" strokeWidth="3" strokeLinecap="square" />

        <path
          d={pathFrom(pointsB)}
          fill="none"
          stroke="#000000"
          strokeWidth="3"
          strokeDasharray="6 6"
          strokeLinecap="square"
        />

        {labels.map((lab, i) => {
          const x = scaleX(i)
          const y = h - 10
          if (i % 2 === 1) return null
          return (
            <text key={lab} x={x} y={y} textAnchor="middle" fontSize="10" fontWeight="800" fill="#292524">
              {lab}
            </text>
          )
        })}
      </svg>
      <div className="aa-line-legend">
        <div className="aa-line-legend-row">
          <span className="aa-line-swatch aa-line-swatch--good" aria-hidden />
          Threats
        </div>
        <div className="aa-line-legend-row">
          <span className="aa-line-swatch aa-line-swatch--blue" aria-hidden />
          Blocks
        </div>
      </div>
    </div>
  )
}

